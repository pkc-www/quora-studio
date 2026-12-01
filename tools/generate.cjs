#!/usr/bin/env node
'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { parseArgs } = require('node:util');

const studioUrl = 'https://pkc-www.github.io/quora-studio/';
const mimeTypes = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};
const assets = {
  video: 'final.mp4',
  cover: 'cover.png',
  copy: 'copy.txt',
  notes: 'publish.md',
  kit: 'quora-studio.zip',
};

async function downloadAsset(page, output, field, filename, timeout) {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout }),
    page.evaluate(({ field, filename }) => {
      const link = document.createElement('a');
      const objectUrl = URL.createObjectURL(window.__studioCliResult[field]);
      link.href = objectUrl;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }, { field, filename }),
  ]);

  const target = path.join(output, filename);
  await download.saveAs(target);
  if ((await fs.stat(target)).size === 0) throw new Error(`文件为空：${filename}`);
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      url: { type: 'string', default: studioUrl },
      music: { type: 'string' },
      channel: { type: 'string' },
      chrome: { type: 'string' },
      timeout: { type: 'string', default: '600000' },
    },
  });
  if (values.help || positionals.length < 1 || positionals.length > 2) {
    console.log('node tools/generate.cjs INPUT.json [OUTPUT] [--url URL] [--music AUDIO_FILE] [--channel chrome | --chrome PATH] [--timeout MS]');
    if (!values.help) process.exitCode = 1;
    return;
  }
  if (values.chrome && values.channel) throw new Error('--chrome 和 --channel 请选择其一');
  const timeout = Number(values.timeout);
  if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2147483647) {
    throw new Error('--timeout 必须是 1 到 2147483647 之间的毫秒数');
  }
  const url = new URL(values.url);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('--url 必须使用 HTTP 或 HTTPS');

  const [inputFile, outputDir = 'output'] = positionals;
  const input = JSON.parse((await fs.readFile(inputFile, 'utf8')).replace(/^\uFEFF/, ''));
  let musicPayload = null;
  if (values.music) {
    const musicPath = path.resolve(values.music);
    const audioBytes = await fs.readFile(musicPath);
    if (audioBytes.length === 0) throw new Error(`音乐文件为空：${values.music}`);
    const ext = path.extname(musicPath).toLowerCase();
    musicPayload = {
      name: path.basename(musicPath),
      type: mimeTypes[ext] || 'application/octet-stream',
      base64: audioBytes.toString('base64'),
    };
  }
  let chromium;
  try {
    ({ chromium } = require('playwright'));
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw new Error('缺少 Playwright，请运行 npm install --no-save --no-package-lock playwright');
  }
  const browser = await chromium.launch({
    ...(values.channel && { channel: values.channel }),
    ...(values.chrome && { executablePath: values.chrome }),
    timeout,
  });

  try {
    const page = await browser.newPage({ acceptDownloads: true });
    const response = await page.goto(url.href, { waitUntil: 'load', timeout });
    if (!response?.ok()) throw new Error(`工作台页面加载失败：HTTP ${response?.status() ?? '未知'}`);
    await page.waitForFunction(() => typeof window.QuoraStudio?.generate === 'function', undefined, {
      timeout: Math.min(timeout, 15000),
    });
    await page.exposeFunction('reportStudioProgress', (percent) => {
      console.error(`生成进度 ${percent}%`);
    });

    const seconds = await page.evaluate(async ({ input, musicPayload, timeout }) => {
      if (musicPayload) {
        const binary = atob(musicPayload.base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        input.audioFile = new File([bytes], musicPayload.name, { type: musicPayload.type });
        input.music = 'upload';
      }
      let timer;
      try {
        let reported = -1;
        const result = await Promise.race([
          window.QuoraStudio.generate(input, {
            onProgress: (percent) => {
              const step = Math.min(100, Math.floor(percent / 10) * 10);
              if (step > reported) {
                reported = step;
                window.reportStudioProgress(step).catch(() => {});
              }
            },
          }),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('视频生成超时')), timeout);
          }),
        ]);
        for (const field of ['video', 'cover', 'copy', 'notes', 'kit']) {
          if (!(result[field] instanceof Blob) || !result[field].size) {
            throw new Error(`缺少生成结果：${field}`);
          }
        }
        if (!Number.isFinite(result.seconds) || result.seconds <= 0) {
          throw new Error('生成结果缺少有效的视频时长');
        }
        window.__studioCliResult = result;
        return result.seconds;
      } finally {
        clearTimeout(timer);
      }
    }, { input, musicPayload, timeout });

    const destination = path.resolve(outputDir);
    await fs.mkdir(destination, { recursive: true });
    const output = await fs.mkdtemp(path.join(destination, 'quora-'));
    console.error(`输出目录 ${output}`);
    for (const [field, filename] of Object.entries(assets)) {
      await downloadAsset(page, output, field, filename, timeout);
    }
    console.log(JSON.stringify({ output, seconds, files: Object.values(assets) }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
