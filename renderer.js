(() => {
  'use strict';

  const WIDTH = 1080;
  const HEIGHT = 1920;
  const FPS = 30;
  const SAMPLE_RATE = 48000;
  const AAC_SAMPLES = 1024;
  const LEFT = 90;
  const BODY_WIDTH = 810;
  const BODY_TOP = 460;
  const BODY_HEIGHT = 1050;
  const LINE_HEIGHT = 94;
  const INITIAL_SPACE = 110;
  const FADE_HEIGHT = 44;
  const PROGRESS_HEIGHT = 4;
  const THEMES = {
    night: {
      bg: '#111827',
      accent: '#d6bd85',
      label: '#b9ad92',
      title: '#e8d7b0',
      body: '#f4f1e8',
      footer: '#8e98aa',
      hlBg: 'rgba(214,189,133,0.19)',
      hlText: '#fde68a',
      glowA: 'rgba(214, 189, 133, 0.11)',
      glowB: 'rgba(148, 163, 184, 0.08)'
    },
    paper: {
      bg: '#f6f3eb',
      accent: '#8c6d3f',
      label: '#7a6f5d',
      title: '#23312d',
      body: '#2b3632',
      footer: '#6e7773',
      hlBg: 'rgba(245,158,11,0.27)',
      hlText: '#9a3412',
      glowA: 'rgba(217, 119, 6, 0.09)',
      glowB: 'rgba(140, 109, 63, 0.07)'
    },
    obsidian: {
      bg: '#09090b',
      accent: '#a3edcf',
      label: '#8b95a5',
      title: '#ffffff',
      body: '#e5e7eb',
      footer: '#71717a',
      hlBg: 'rgba(163,237,207,0.18)',
      hlText: '#fde047',
      glowA: 'rgba(163, 237, 207, 0.10)',
      glowB: 'rgba(113, 113, 122, 0.08)'
    }
  };
  const FONT_SIZES = {
    small: 0.88,
    medium: 1.0,
    large: 1.15
  };
  const KINSOKU_NO_START = new Set('，。！？；：、）》】”’」』〉》…—,.!?;:)]}');
  const KINSOKU_NO_END = new Set('（《【“‘「『〈([{');
  const FONT_STACK = '"Quora CJK", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
  const musicUrl = new URL('assets/music.aac', document.currentScript.src);
  const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

  function resolveTheme(name) {
    return THEMES[name] || THEMES.night;
  }

  function resolveFontScale(name) {
    return FONT_SIZES[name] || FONT_SIZES.medium;
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function canvas(width, height) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const context = surface.getContext('2d', { alpha: false });
    context.textBaseline = 'top';
    return [surface, context];
  }

  function setFont(context, size) {
    context.font = `${size}px ${FONT_STACK}`;
  }

  function parseInlineSpans(line) {
    const segments = [];
    const regex = /\*\*([^*\n]+)\*\*/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        segments.push({ text: line.slice(lastIndex, match.index), highlight: false });
      }
      segments.push({ text: match[1], highlight: true });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      segments.push({ text: line.slice(lastIndex), highlight: false });
    }
    return segments;
  }

  function toHighlightRuns(text, hlMask) {
    const runs = [];
    for (let i = 0; i < text.length; ) {
      const highlight = Boolean(hlMask[i]);
      let j = i + 1;
      while (j < text.length && Boolean(hlMask[j]) === highlight) j++;
      runs.push({ text: text.slice(i, j), highlight });
      i = j;
    }
    return runs;
  }

  function popTrailingOpening(text, hlMask) {
    const chars = Array.from(text);
    let carry = '';
    const carryHl = [];
    const maskCopy = hlMask.slice();
    while (chars.length > 0 && KINSOKU_NO_END.has(chars[chars.length - 1])) {
      const ch = chars.pop();
      carry = ch + carry;
      const unitLen = ch.length;
      const sliced = maskCopy.splice(maskCopy.length - unitLen, unitLen);
      carryHl.unshift(...sliced);
    }
    return [chars.join(''), maskCopy, carry, carryHl];
  }

  function trimTrailingSpaces(text, hlMask) {
    let trimmed = text;
    const mask = hlMask.slice();
    while (trimmed.length > 0 && /\s$/u.test(trimmed)) {
      trimmed = trimmed.slice(0, -1);
      mask.pop();
    }
    return [trimmed, mask];
  }

  function wrapRuns(context, rawText, maxWidth = BODY_WIDTH, parseHighlights = true) {
    let plain = '';
    const hlMask = [];
    if (parseHighlights) {
      for (const seg of parseInlineSpans(rawText)) {
        plain += seg.text;
        for (let i = 0; i < seg.text.length; i++) hlMask.push(seg.highlight);
      }
    } else {
      plain = rawText;
      for (let i = 0; i < rawText.length; i++) hlMask.push(false);
    }

    const tokenStrings = plain.match(/[A-Za-z0-9]+(?:[',._-][A-Za-z0-9]+)*|./gu) || [];
    const tokens = [];
    let cursor = 0;
    for (const tokenText of tokenStrings) {
      tokens.push({ text: tokenText, hl: hlMask.slice(cursor, cursor + tokenText.length) });
      cursor += tokenText.length;
    }

    const safeWidth = maxWidth + 45;
    const lines = [];
    let line = '';
    let lineHl = [];

    const flushLine = (text, mask) => {
      if (text) lines.push(toHighlightRuns(text, mask));
    };

    const pushToken = ({ text: token, hl: tokenHl }) => {
      if (!line && /^\s+$/u.test(token)) return;
      const candidate = line + token;
      if (!line || context.measureText(candidate).width <= maxWidth) {
        line = candidate;
        lineHl.push(...tokenHl);
        return;
      }
      if (/^\s+$/u.test(token)) {
        const [trimmed, trimmedHl] = trimTrailingSpaces(line, lineHl);
        flushLine(trimmed, trimmedHl);
        line = '';
        lineHl = [];
        return;
      }
      if (KINSOKU_NO_START.has(token) && context.measureText(candidate).width <= safeWidth) {
        line = candidate;
        lineHl.push(...tokenHl);
        return;
      }
      const [prefix, prefixHl, carry, carryHl] = popTrailingOpening(line, lineHl);
      const [trimmedPrefix, trimmedPrefixHl] = trimTrailingSpaces(prefix, prefixHl);
      if (trimmedPrefix) {
        flushLine(trimmedPrefix, trimmedPrefixHl);
        line = carry;
        lineHl = carryHl;
      } else {
        const [trimmedLine, trimmedLineHl] = trimTrailingSpaces(line, lineHl);
        flushLine(trimmedLine, trimmedLineHl);
        line = '';
        lineHl = [];
      }
      const nextCandidate = line + token;
      if (context.measureText(nextCandidate).width <= maxWidth) {
        line = nextCandidate;
        lineHl.push(...tokenHl);
        return;
      }
      // Split an oversized single token (e.g. long URL) by character.
      let pos = 0;
      for (const ch of Array.from(token)) {
        const chHl = tokenHl.slice(pos, pos + ch.length);
        pos += ch.length;
        const charCandidate = line + ch;
        if (line && context.measureText(charCandidate).width > maxWidth) {
          flushLine(line, lineHl);
          line = ch;
          lineHl = chHl;
        } else {
          line = charCandidate;
          lineHl.push(...chHl);
        }
      }
    };

    for (const token of tokens) {
      pushToken(token);
    }
    const [finalLine, finalHl] = trimTrailingSpaces(line, lineHl);
    flushLine(finalLine, finalHl);
    return lines;
  }

  function wrap(context, text, maxWidth = BODY_WIDTH) {
    return wrapRuns(context, text, maxWidth, false).map(runs => runs.map(run => run.text).join(''));
  }

  function fillRoundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, width, height, r);
    } else {
      context.moveTo(x + r, y);
      context.lineTo(x + width - r, y);
      context.quadraticCurveTo(x + width, y, x + width, y + r);
      context.lineTo(x + width, y + height - r);
      context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
      context.lineTo(x + r, y + height);
      context.quadraticCurveTo(x, y + height, x, y + height - r);
      context.lineTo(x, y + r);
      context.quadraticCurveTo(x, y, x + r, y);
      context.closePath();
    }
    context.fill();
  }

  function ellipsize(context, text) {
    if (context.measureText(text).width <= BODY_WIDTH) return text;
    const characters = Array.from(text);
    let low = 0;
    let high = characters.length;
    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2);
      if (context.measureText(characters.slice(0, middle).join('') + '…').width <= BODY_WIDTH) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return characters.slice(0, low).join('') + '…';
  }

  function sourceHost(url) {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return '';
      const host = parsed.hostname;
      return host === 'quora.com' || host.endsWith('.quora.com') ? 'Quora' : host;
    } catch {
      return '';
    }
  }

  function createLayout(context, spec) {
    const theme = resolveTheme(spec.theme);
    const fontScale = resolveFontScale(spec.fontSize);
    const bodyFontSize = Math.round(54 * fontScale);
    const lineHeight = Math.round(LINE_HEIGHT * fontScale);
    const paragraphGapSize = Math.round(36 * fontScale);

    context.fillStyle = theme.bg;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    const host = sourceHost(spec.url);
    context.fillStyle = theme.accent;
    context.fillRect(LEFT, 85, 75, 6);
    setFont(context, 26);
    context.fillStyle = theme.label;
    context.fillText(host === 'Quora' ? 'QUORA · 中文阅读' : '文字阅读', LEFT, 110);
    const title = spec.title.trim().replace(/\s+/gu, ' ');
    let titleLines;
    for (let size = 72; size >= 30; size -= 3) {
      setFont(context, size);
      titleLines = wrap(context, title);
      if (titleLines.length <= 3) break;
    }
    if (titleLines.length > 3) {
      titleLines = [...titleLines.slice(0, 2), ellipsize(context, titleLines.slice(2).join(''))];
    }
    context.fillStyle = theme.title;
    titleLines.forEach((line, index) => context.fillText(line, LEFT, 177 + index * 88));
    const credits = [spec.kind, host && `来源：${host}`, spec.author && `作者：${spec.author}`];
    setFont(context, 26);
    context.fillStyle = theme.footer;
    credits.filter(Boolean).forEach((line, index) => {
      context.fillText(ellipsize(context, line.replace(/\s+/gu, ' ')), LEFT, 1585 + index * 42);
    });

    const rows = [];
    let offset = 0;
    let paragraphGap = false;
    setFont(context, bodyFontSize);
    for (const rawLine of spec.text.split(/\r\n|\r|\n/u)) {
      const line = rawLine.trim();
      if (!line) {
        paragraphGap = rows.length > 0;
        continue;
      }
      if (paragraphGap) offset += paragraphGapSize;
      paragraphGap = false;
      for (const runs of wrapRuns(context, line, BODY_WIDTH, true)) {
        rows.push({ runs, offset });
        offset += lineHeight;
      }
    }
    return {
      theme,
      bgMode: spec.bgMode === 'dynamic' ? 'dynamic' : 'solid',
      bodyFontSize,
      lineHeight,
      rows,
      travel: Math.max(100, offset - Math.floor(BODY_HEIGHT * 0.55) + INITIAL_SPACE)
    };
  }

  function drawBreathingGlow(context, theme, frame) {
    const t = frame / FPS;
    const x1 = LEFT + BODY_WIDTH * (0.35 + 0.14 * Math.sin(t * 0.45));
    const y1 = BODY_TOP + BODY_HEIGHT * (0.32 + 0.11 * Math.cos(t * 0.35));
    const r1 = BODY_WIDTH * (0.58 + 0.06 * Math.sin(t * 0.7));
    const grad1 = context.createRadialGradient(x1, y1, 0, x1, y1, r1);
    grad1.addColorStop(0, theme.glowA);
    grad1.addColorStop(1, hexToRgba(theme.bg, 0));
    context.fillStyle = grad1;
    context.fillRect(LEFT - 12, BODY_TOP, BODY_WIDTH + 72, BODY_HEIGHT);

    const x2 = LEFT + BODY_WIDTH * (0.68 + 0.11 * Math.cos(t * 0.4));
    const y2 = BODY_TOP + BODY_HEIGHT * (0.68 + 0.11 * Math.sin(t * 0.5));
    const r2 = BODY_WIDTH * (0.52 + 0.05 * Math.cos(t * 0.6));
    const grad2 = context.createRadialGradient(x2, y2, 0, x2, y2, r2);
    grad2.addColorStop(0, theme.glowB);
    grad2.addColorStop(1, hexToRgba(theme.bg, 0));
    context.fillStyle = grad2;
    context.fillRect(LEFT - 12, BODY_TOP, BODY_WIDTH + 72, BODY_HEIGHT);
  }

  function createPainter(context, { theme, bgMode, bodyFontSize, lineHeight, rows, travel }, frameCount) {
    context.save();
    context.beginPath();
    context.rect(LEFT - 12, BODY_TOP, BODY_WIDTH + 72, BODY_HEIGHT);
    context.clip();
    setFont(context, bodyFontSize);

    const bgTransparent = hexToRgba(theme.bg, 0);
    const topFade = context.createLinearGradient(0, BODY_TOP, 0, BODY_TOP + FADE_HEIGHT);
    topFade.addColorStop(0, theme.bg);
    topFade.addColorStop(1, bgTransparent);

    const bottomFadeTop = BODY_TOP + BODY_HEIGHT - FADE_HEIGHT;
    const bottomFade = context.createLinearGradient(0, bottomFadeTop, 0, BODY_TOP + BODY_HEIGHT);
    bottomFade.addColorStop(0, bgTransparent);
    bottomFade.addColorStop(1, theme.bg);

    const capsuleHeight = Math.round(bodyFontSize * 1.16);
    const capsuleRadius = Math.round(bodyFontSize * 0.22);

    let firstRow = 0;
    let previousPosition;
    let previousProgressWidth;
    return frame => {
      // Hold the opening for two seconds and the last paragraph for three.
      const fraction = Math.min(1, Math.max(0, (frame - FPS * 2) / (frameCount - FPS * 5)));
      const position = Math.round(travel * fraction) - INITIAL_SPACE;
      const progressWidth = Math.round(BODY_WIDTH * fraction);
      if (bgMode !== 'dynamic' && position === previousPosition && progressWidth === previousProgressWidth) return;
      previousPosition = position;
      previousProgressWidth = progressWidth;

      context.fillStyle = theme.bg;
      context.fillRect(LEFT - 12, BODY_TOP, BODY_WIDTH + 72, BODY_HEIGHT);
      if (bgMode === 'dynamic') drawBreathingGlow(context, theme, frame);

      while (firstRow < rows.length && rows[firstRow].offset + lineHeight <= position) {
        firstRow++;
      }
      for (let index = firstRow; index < rows.length; index++) {
        const row = rows[index];
        if (row.offset >= position + BODY_HEIGHT) break;
        const y = BODY_TOP + row.offset - position;
        let x = LEFT;
        for (const run of row.runs) {
          const runWidth = context.measureText(run.text).width;
          if (run.highlight) {
            context.fillStyle = theme.hlBg;
            fillRoundedRect(context, x - 5, y - 3, runWidth + 10, capsuleHeight, capsuleRadius);
            context.fillStyle = theme.hlText;
          } else {
            context.fillStyle = theme.body;
          }
          context.fillText(run.text, x, y);
          x += runWidth;
        }
      }

      // Top and bottom viewport fade masks so scrolling lines enter and exit softly.
      context.fillStyle = topFade;
      context.fillRect(LEFT - 12, BODY_TOP, BODY_WIDTH + 72, FADE_HEIGHT);
      context.fillStyle = bottomFade;
      context.fillRect(LEFT - 12, bottomFadeTop, BODY_WIDTH + 72, FADE_HEIGHT);

      // Subtle bottom reading progress bar.
      const barY = BODY_TOP + BODY_HEIGHT - PROGRESS_HEIGHT;
      context.save();
      context.globalAlpha = 0.22;
      context.fillStyle = theme.footer;
      context.fillRect(LEFT, barY, BODY_WIDTH, PROGRESS_HEIGHT);
      context.restore();
      if (progressWidth > 0) {
        context.fillStyle = theme.accent;
        context.fillRect(LEFT, barY, progressWidth, PROGRESS_HEIGHT);
      }
    };
  }

  function makeCover(surface) {
    return new Promise((resolve, reject) => {
      surface.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('生成封面失败。'));
      }, 'image/png');
    });
  }

  async function videoConfig() {
    if (!globalThis.VideoEncoder || !globalThis.VideoFrame) {
      throw new Error('当前浏览器无法使用 WebCodecs 导出 H.264 MP4。请使用支持 H.264 编码的 Chrome 或 Edge，并通过 HTTPS 打开。');
    }
    const base = {
      width: WIDTH,
      height: HEIGHT,
      bitrate: 3500000,
      framerate: FPS,
      latencyMode: 'realtime',
      avc: { format: 'avc' }
    };
    for (const codec of ['avc1.420028', 'avc1.4d0028', 'avc1.640028']) {
      const config = { ...base, codec };
      try {
        if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
      } catch {
        // Try the remaining H.264 profiles if a browser rejects this profile.
      }
    }
    throw new Error('当前浏览器或设备不支持 1080×1920 的 H.264 编码。请尝试最新版 Chrome 或 Edge。');
  }

  function audioTimestamp(samples) {
    return Math.round(samples * 1000000 / SAMPLE_RATE);
  }

  function readAdts(bytes) {
    const frames = [];
    let offset = 0;
    while (offset + 7 <= bytes.length) {
      const noCrc = bytes[offset + 1] & 1;
      const objectType = (bytes[offset + 2] >> 6) + 1;
      const rateIndex = (bytes[offset + 2] >> 2) & 15;
      const channels = ((bytes[offset + 2] & 1) << 2) | (bytes[offset + 3] >> 6);
      const length = ((bytes[offset + 3] & 3) << 11) | (bytes[offset + 4] << 3) |
        (bytes[offset + 5] >> 5);
      const headerSize = noCrc ? 7 : 9;
      if (bytes[offset] !== 0xff || (bytes[offset + 1] & 0xf6) !== 0xf0 ||
          objectType !== 2 || rateIndex !== 3 || channels !== 1 ||
          (bytes[offset + 6] & 3) !== 0 || length <= headerSize ||
          offset + length > bytes.length) break;
      frames.push(bytes.subarray(offset + headerSize, offset + length));
      offset += length;
    }
    if (!frames.length || offset !== bytes.length) {
      throw new Error('内置音乐文件不是有效的 48 kHz 单声道 AAC。');
    }
    return frames;
  }

  const AAC_CONFIG = {
    codec: 'mp4a.40.2',
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 2,
    bitrate: 128000,
    aac: { format: 'aac' }
  };

  async function supportsAacEncoder() {
    return Boolean(
      globalThis.AudioEncoder &&
      globalThis.AudioData &&
      (await AudioEncoder.isConfigSupported(AAC_CONFIG).catch(() => ({ supported: false }))).supported
    );
  }

  async function decodeAudioBuffer(arrayBuffer, decodeError, emptyError) {
    let decoded;
    try {
      const decoder = new OfflineAudioContext(2, 1, SAMPLE_RATE);
      decoded = await decoder.decodeAudioData(arrayBuffer);
    } catch {
      throw new Error(decodeError);
    }
    if (decoded.length < 1) throw new Error(emptyError);
    return decoded;
  }

  async function encodePcmToAac(decoded, seconds, encodeError, options = {}) {
    const startSeconds = Number.isFinite(options.startSeconds) && options.startSeconds > 0 ? options.startSeconds : 0;
    const volume = Number.isFinite(options.volume) && options.volume >= 0.1 && options.volume <= 1.0 ? options.volume : 0.6;
    const rawStartSample = startSeconds > 0 ? Math.floor(startSeconds * SAMPLE_RATE) : 0;
    const startSample = rawStartSample < decoded.length ? rawStartSample : 0;

    const left = decoded.getChannelData(0);
    const right = decoded.getChannelData(Math.min(1, decoded.numberOfChannels - 1));
    const chunks = [];
    const expectedFrames = Math.floor(seconds * SAMPLE_RATE / AAC_SAMPLES);
    const sampleCount = expectedFrames * AAC_SAMPLES;
    let encodingError;
    let outputIndex = 0;
    const encoder = new AudioEncoder({
      output(chunk, metadata) {
        // AAC encoders may emit priming or padding packets. Keep a contiguous
        // zero-based timeline and cap output to the requested frame count.
        if (outputIndex >= expectedFrames) return;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const timestamp = audioTimestamp(outputIndex * AAC_SAMPLES);
        const duration = audioTimestamp((outputIndex + 1) * AAC_SAMPLES) - timestamp;
        chunks.push({ data, timestamp, duration, metadata });
        outputIndex++;
      },
      error(error) {
        encodingError = error;
      }
    });
    const blockSize = 8192;
    try {
      encoder.configure(AAC_CONFIG);
      for (let offset = 0; offset < sampleCount; offset += blockSize) {
        while (encoder.encodeQueueSize >= 4 && !encodingError) await nextTask();
        if (encodingError) throw encodingError;
        const count = Math.min(blockSize, sampleCount - offset);
        const samples = new Float32Array(count * 2);
        for (let index = 0; index < count; index++) {
          const outputSample = offset + index;
          const inputSample = (startSample + outputSample) % decoded.length;
          const fade = Math.min(1, outputSample / SAMPLE_RATE,
            (sampleCount - outputSample - 1) / (SAMPLE_RATE * 2));
          samples[index] = left[inputSample] * fade * volume;
          samples[count + index] = right[inputSample] * fade * volume;
        }
        const block = new AudioData({
          format: 'f32-planar',
          sampleRate: SAMPLE_RATE,
          numberOfFrames: count,
          numberOfChannels: 2,
          timestamp: audioTimestamp(offset),
          data: samples
        });
        try {
          encoder.encode(block);
        } finally {
          block.close();
        }
      }
      await encoder.flush();
      if (encodingError) throw encodingError;
      if (chunks.length === 0) throw new Error('AAC 输出长度异常。');
    } catch (error) {
      throw new Error(encodeError, { cause: error });
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
    let index = 0;
    return {
      channels: 2,
      write(muxer, through) {
        while (index < chunks.length && chunks[index].timestamp <= through) {
          const { data, timestamp, duration, metadata } = chunks[index];
          muxer.addAudioChunkRaw(data, 'key', timestamp, duration, metadata);
          chunks[index] = null;
          index++;
        }
      }
    };
  }

  async function builtinAudio(seconds) {
    let response;
    try {
      response = await fetch(musicUrl, { mode: 'same-origin' });
    } catch {
      throw new Error('无法载入内置音乐，请重新打开页面或选择无音乐。');
    }
    if (!response.ok) throw new Error('无法载入内置音乐，请重新打开页面或选择无音乐。');
    const buffer = await response.arrayBuffer();

    if (await supportsAacEncoder()) {
      const decoded = await decodeAudioBuffer(
        buffer,
        '无法解码内置音乐，请重新打开页面或选择无音乐。',
        '内置音乐没有可用音频。'
      );
      return encodePcmToAac(decoded, seconds, '内置音乐的 AAC 编码失败。');
    }

    const frames = readAdts(new Uint8Array(buffer));
    const frameCount = Math.floor(seconds * SAMPLE_RATE / AAC_SAMPLES);
    const metadata = {
      decoderConfig: {
        codec: 'mp4a.40.2',
        sampleRate: SAMPLE_RATE,
        numberOfChannels: 1,
        description: Uint8Array.of(0x11, 0x88)
      }
    };

    let index = 0;
    return {
      channels: 1,
      write(muxer, through) {
        while (index < frameCount) {
          const timestamp = audioTimestamp(index * AAC_SAMPLES);
          if (timestamp > through) break;
          const end = audioTimestamp((index + 1) * AAC_SAMPLES);
          muxer.addAudioChunkRaw(frames[index % frames.length], 'key', timestamp, end - timestamp,
            index === 0 ? metadata : undefined);
          index++;
        }
      }
    };
  }

  async function uploadAudio(file, seconds, spec = {}) {
    if (!file) throw new Error('请先选择背景音乐文件。');
    if (!(await supportsAacEncoder())) {
      throw new Error('当前浏览器不支持上传音乐所需的 AAC 编码。请选择内置音乐或无音乐，或者更换支持 AAC 编码的浏览器。');
    }
    const decoded = await decodeAudioBuffer(
      await file.arrayBuffer(),
      '无法解码上传的音乐，请选择浏览器支持的 MP3、WAV、M4A 或 MP4/MOV 文件。',
      '上传的音乐没有可用音频。'
    );
    const musicStart = Number.isFinite(spec.musicStart) && spec.musicStart >= 0 ? spec.musicStart : 0;
    const musicVolume = Number.isFinite(spec.musicVolume) && spec.musicVolume >= 0.1 && spec.musicVolume <= 1.0
      ? spec.musicVolume
      : 0.65;
    return encodePcmToAac(decoded, seconds, '上传音乐的 AAC 编码失败。', {
      startSeconds: musicStart,
      volume: musicVolume
    });
  }

  async function render(spec, onProgress = () => {}) {
    const seconds = spec.duration;
    if (!Number.isInteger(seconds) || seconds < 15 || seconds > 900) {
      throw new Error('视频时长须为 15 到 900 秒之间的整数。');
    }
    if (!window.Mp4Muxer) throw new Error('MP4 封装组件未加载，请刷新页面。');

    onProgress(0);
    const config = await videoConfig();
    const fontScale = resolveFontScale(spec.fontSize);
    const bodyFontSize = Math.round(54 * fontScale);
    const fontSample = Array.from(new Set(Array.from(
      `中文文字阅读来源作者${spec.title}${spec.text}${spec.author || ''}${spec.kind || ''}`
    ))).join('');
    // Request the matching same-origin subset faces before drawing any frames.
    await document.fonts.load(`${bodyFontSize}px "Quora CJK"`, fontSample);
    onProgress(4);

    let audio;
    if (spec.music === 'builtin') audio = await builtinAudio(seconds);
    if (spec.music === 'upload') audio = await uploadAudio(spec.audioFile, seconds, spec);
    onProgress(10);

    const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: FPS },
      ...(audio && { audio: { codec: 'aac', sampleRate: SAMPLE_RATE, numberOfChannels: audio.channels } }),
      fastStart: 'in-memory'
    });

    const [surface, context] = canvas(WIDTH, HEIGHT);
    const frameCount = seconds * FPS;
    const layout = createLayout(context, spec);
    const paint = createPainter(context, layout, frameCount);
    paint(0);
    const cover = await makeCover(surface);

    let failure;
    let rendered = 0;
    const encoder = new VideoEncoder({
      output(chunk, metadata) {
        if (failure) return;
        try {
          muxer.addVideoChunk(chunk, metadata);
          audio?.write(muxer, chunk.timestamp + (chunk.duration || 0));
          rendered++;
        } catch (error) {
          failure = error;
        }
      },
      error(error) {
        failure = error;
      }
    });
    try {
      encoder.configure(config);
      for (let frame = 0; frame < frameCount; frame++) {
        while (encoder.encodeQueueSize >= 4 && !failure) await nextTask();
        if (failure) throw failure;
        paint(frame);
        const timestamp = Math.round(frame * 1000000 / FPS);
        const duration = Math.round((frame + 1) * 1000000 / FPS) - timestamp;
        const sample = new VideoFrame(surface, { timestamp, duration });
        try {
          encoder.encode(sample, { keyFrame: frame % (2 * FPS) === 0 });
        } finally {
          sample.close();
        }
        if (frame % 12 === 0) {
          onProgress(10 + Math.floor(86 * rendered / frameCount));
          await nextTask();
        }
      }
      await encoder.flush();
      if (failure) throw failure;
      if (rendered !== frameCount) throw new Error('浏览器丢失了编码帧。');
      audio?.write(muxer, Infinity);
      onProgress(98);
      muxer.finalize();
    } catch (error) {
      throw new Error(`H.264 视频导出失败。${error.message || ''}`, { cause: error });
    } finally {
      if (encoder.state !== 'closed') encoder.close();
    }
    const video = new Blob([target.buffer], { type: 'video/mp4' });
    onProgress(100);
    return { video, cover, seconds };
  }

  window.QuoraRenderer = { render };
})();
