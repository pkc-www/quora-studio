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
  const BACKGROUND = '#111827';
  const FONT_STACK = '"Quora CJK", "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
  const musicUrl = new URL('assets/music.aac', document.currentScript.src);
  const nextTask = () => new Promise(resolve => setTimeout(resolve, 0));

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

  function wrap(context, text) {
    const lines = [];
    let line = '';
    for (const character of text) {
      const candidate = line + character;
      if (line && context.measureText(candidate).width > BODY_WIDTH) {
        if ('，。！？；：、）》】,.!?;:'.includes(character)) {
          line = candidate;
        } else {
          lines.push(line);
          line = character;
        }
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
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
    context.fillStyle = BACKGROUND;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    const host = sourceHost(spec.url);
    context.fillStyle = '#d6bd85';
    context.fillRect(LEFT, 85, 75, 6);
    setFont(context, 26);
    context.fillStyle = '#b9ad92';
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
    context.fillStyle = '#e8d7b0';
    titleLines.forEach((line, index) => context.fillText(line, LEFT, 177 + index * 88));
    const credits = [spec.kind, host && `来源：${host}`, spec.author && `作者：${spec.author}`];
    setFont(context, 26);
    context.fillStyle = '#8e98aa';
    credits.filter(Boolean).forEach((line, index) => {
      context.fillText(ellipsize(context, line.replace(/\s+/gu, ' ')), LEFT, 1585 + index * 42);
    });

    const rows = [];
    let offset = 0;
    let paragraphGap = false;
    setFont(context, 54);
    for (const rawLine of spec.text.split(/\r\n|\r|\n/u)) {
      const line = rawLine.trim();
      if (!line) {
        paragraphGap = rows.length > 0;
        continue;
      }
      if (paragraphGap) offset += 36;
      paragraphGap = false;
      for (const text of wrap(context, line)) {
        rows.push({ text, offset });
        offset += LINE_HEIGHT;
      }
    }
    return {
      rows,
      travel: Math.max(100, offset - Math.floor(BODY_HEIGHT * 0.55) + INITIAL_SPACE)
    };
  }

  function createPainter(context, { rows, travel }, frameCount) {
    context.save();
    context.beginPath();
    context.rect(LEFT, BODY_TOP, BODY_WIDTH + 60, BODY_HEIGHT);
    context.clip();
    setFont(context, 54);

    let firstRow = 0;
    let previousPosition;
    return frame => {
      // Hold the opening for two seconds and the last paragraph for three.
      const fraction = Math.min(1, Math.max(0, (frame - FPS * 2) / (frameCount - FPS * 5)));
      const position = Math.round(travel * fraction) - INITIAL_SPACE;
      if (position === previousPosition) return;
      previousPosition = position;
      context.fillStyle = BACKGROUND;
      context.fillRect(LEFT, BODY_TOP, BODY_WIDTH + 60, BODY_HEIGHT);
      while (firstRow < rows.length && rows[firstRow].offset + LINE_HEIGHT <= position) {
        firstRow++;
      }
      context.fillStyle = '#f4f1e8';
      for (let index = firstRow; index < rows.length; index++) {
        const row = rows[index];
        if (row.offset >= position + BODY_HEIGHT) break;
        context.fillText(row.text, LEFT, BODY_TOP + row.offset - position);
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

  async function builtinAudio(seconds) {
    let response;
    try {
      response = await fetch(musicUrl, { mode: 'same-origin' });
    } catch {
      throw new Error('无法载入内置音乐，请重新打开页面或选择无音乐。');
    }
    if (!response.ok) throw new Error('无法载入内置音乐，请重新打开页面或选择无音乐。');
    const frames = readAdts(new Uint8Array(await response.arrayBuffer()));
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

  async function uploadAudio(file, seconds) {
    if (!file) throw new Error('请先选择背景音乐文件。');
    const config = {
      codec: 'mp4a.40.2',
      sampleRate: SAMPLE_RATE,
      numberOfChannels: 2,
      bitrate: 128000,
      aac: { format: 'aac' }
    };
    if (!(globalThis.AudioEncoder && globalThis.AudioData &&
        (await AudioEncoder.isConfigSupported(config).catch(() => ({ supported: false }))).supported)) {
      throw new Error('当前浏览器不支持上传音乐所需的 AAC 编码。请选择内置音乐或无音乐，或者更换支持 AAC 编码的浏览器。');
    }

    let decoded;
    try {
      const decoder = new OfflineAudioContext(2, 1, SAMPLE_RATE);
      decoded = await decoder.decodeAudioData(await file.arrayBuffer());
    } catch {
      throw new Error('无法解码上传的音乐，请选择浏览器支持的 MP3、WAV 或 M4A 文件。');
    }
    if (decoded.length < 1) throw new Error('上传的音乐没有可用音频。');
    const left = decoded.getChannelData(0);
    const right = decoded.getChannelData(Math.min(1, decoded.numberOfChannels - 1));
    const chunks = [];
    const sampleCount = Math.floor(seconds * SAMPLE_RATE / AAC_SAMPLES) * AAC_SAMPLES;
    let encodingError;
    let outputIndex = 0;
    const encoder = new AudioEncoder({
      output(chunk, metadata) {
        // AAC encoders may emit a priming or padding packet. Use a contiguous
        // timeline beginning at zero and keep just the requested sample count.
        if (outputIndex * AAC_SAMPLES >= sampleCount) return;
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
      encoder.configure(config);
      for (let offset = 0; offset < sampleCount; offset += blockSize) {
        while (encoder.encodeQueueSize >= 4 && !encodingError) await nextTask();
        if (encodingError) throw encodingError;
        const count = Math.min(blockSize, sampleCount - offset);
        const samples = new Float32Array(count * 2);
        for (let index = 0; index < count; index++) {
          const outputSample = offset + index;
          const inputSample = outputSample % decoded.length;
          const fade = Math.min(1, outputSample / SAMPLE_RATE,
            (sampleCount - outputSample - 1) / (SAMPLE_RATE * 2));
          samples[index] = left[inputSample] * fade * 0.6;
          samples[count + index] = right[inputSample] * fade * 0.6;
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
      if (chunks.length !== sampleCount / AAC_SAMPLES) throw new Error('AAC 输出长度异常。');
    } catch (error) {
      throw new Error('上传音乐的 AAC 编码失败。', { cause: error });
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

  async function render(spec, onProgress = () => {}) {
    const seconds = spec.duration;
    if (!Number.isInteger(seconds) || seconds < 15 || seconds > 900) {
      throw new Error('视频时长须为 15 到 900 秒之间的整数。');
    }
    if (!window.Mp4Muxer) throw new Error('MP4 封装组件未加载，请刷新页面。');

    onProgress(0);
    const config = await videoConfig();
    const fontSample = Array.from(new Set(Array.from(
      `中文文字阅读来源作者${spec.title}${spec.text}${spec.author || ''}${spec.kind || ''}`
    ))).join('');
    // Request the matching same-origin subset faces before drawing any frames.
    await document.fonts.load('54px "Quora CJK"', fontSample);
    onProgress(4);

    let audio;
    if (spec.music === 'builtin') audio = await builtinAudio(seconds);
    if (spec.music === 'upload') audio = await uploadAudio(spec.audioFile, seconds);
    onProgress(10);

    const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: FPS },
      ...(audio && { audio: { codec: 'aac', sampleRate: SAMPLE_RATE, numberOfChannels: audio.channels } }),
      fastStart: false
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
