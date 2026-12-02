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
  const COVER_HEADLINE_FONT_STACK = '"Quora CJK Heavy", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", "Quora CJK", sans-serif';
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

  function setFont(context, size, weight = '400', stack = FONT_STACK) {
    context.font = `${weight} ${size}px ${stack}`;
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

  function ellipsize(context, text, maxWidth = BODY_WIDTH) {
    if (context.measureText(text).width <= maxWidth) return text;
    const characters = Array.from(text);
    let low = 0;
    let high = characters.length;
    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2);
      if (context.measureText(characters.slice(0, middle).join('') + '…').width <= maxWidth) {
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

  async function encodeVideoLoop({ config, surface, frameCount, paint, audio, onProgress, progressStart = 10, progressSpan = 86 }) {
    const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: FPS },
      ...(audio && { audio: { codec: 'aac', sampleRate: SAMPLE_RATE, numberOfChannels: audio.channels } }),
      fastStart: 'in-memory'
    });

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
          onProgress(progressStart + Math.floor(progressSpan * rendered / frameCount));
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
    return new Blob([target.buffer], { type: 'video/mp4' });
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

    const [surface, context] = canvas(WIDTH, HEIGHT);
    const frameCount = seconds * FPS;
    const layout = createLayout(context, spec);
    const paint = createPainter(context, layout, frameCount);
    paint(0);
    const cover = await makeCover(surface);

    const video = await encodeVideoLoop({
      config,
      surface,
      frameCount,
      paint,
      audio,
      onProgress,
      progressStart: 10,
      progressSpan: 86
    });
    onProgress(100);
    return { video, cover, seconds };
  }

  const CARD_W = 1080;
  const CARD_H = 1440;
  const MORANDI_AVATARS = ['#8E6E63', '#6E8594', '#7C8B74', '#9A7D65', '#76718B', '#8F6A73'];
  const DECK_PRESETS = {
    'quora-editorial': {
      coverBgTop: '#8E1C21',
      coverBgBottom: '#5C1015',
      coverInk: '#FFFDF9',
      coverMuted: '#FCECC9',
      coverBadgeBg: '#F3D59B',
      coverBadgeInk: '#5C1015',
      coverHlBg: 'rgba(243,213,155,0.24)',
      coverHlInk: '#FDE68A',
      coverDarkHl: true,
      coverCardBg: '#FCFBF8',
      coverCardInk: '#1C1917',
      coverCardMuted: '#6B655E',
      innerBg: '#F7F3EB',
      innerCardBg: '#FFFDF9',
      innerCardBorder: '#E5DDD0',
      innerBorderWidth: 1.5,
      innerInk: '#1C1917',
      innerMuted: '#6B655E',
      accent: '#9E1F24',
      innerHlBg: 'rgba(250,204,21,0.35)',
      innerHlInk: '#1C1917',
      innerDarkHl: false,
      vocabBg: '#EFEAE0',
      vocabInk: '#1C1917',
      vocabMuted: '#6B655E'
    },
    'ivory-ink': {
      coverBgTop: '#F7F2E8',
      coverBgBottom: '#EDE4D3',
      coverInk: '#1E1B18',
      coverMuted: '#6B655E',
      coverBadgeBg: '#9E1F24',
      coverBadgeInk: '#FFFDF9',
      coverHlBg: 'rgba(253,224,71,0.52)',
      coverHlInk: '#1E1B18',
      coverDarkHl: false,
      coverCardBg: '#FFFDF9',
      coverCardInk: '#1E1B18',
      coverCardMuted: '#6B655E',
      innerBg: '#F5EFE4',
      innerCardBg: '#FFFDF9',
      innerCardBorder: '#DFD5C3',
      innerBorderWidth: 1.5,
      innerInk: '#1E1B18',
      innerMuted: '#6B655E',
      accent: '#9E1F24',
      innerHlBg: 'rgba(253,224,71,0.52)',
      innerHlInk: '#1E1B18',
      innerDarkHl: false,
      vocabBg: '#E9E1D2',
      vocabInk: '#1E1B18',
      vocabMuted: '#6B655E'
    },
    'noir-gold': {
      coverBgTop: '#14171F',
      coverBgBottom: '#0B0D12',
      coverInk: '#F3EFE6',
      coverMuted: '#9BA3B4',
      coverBadgeBg: '#D4B475',
      coverBadgeInk: '#0B0D12',
      coverHlBg: 'rgba(212,180,117,0.22)',
      coverHlInk: '#FDE68A',
      coverDarkHl: true,
      coverCardBg: '#181C26',
      coverCardInk: '#F3EFE6',
      coverCardMuted: '#9BA3B4',
      innerBg: '#11141C',
      innerCardBg: '#181C26',
      innerCardBorder: '#272D3D',
      innerBorderWidth: 1.5,
      innerInk: '#F3EFE6',
      innerMuted: '#9BA3B4',
      accent: '#D4B475',
      innerHlBg: 'rgba(212,180,117,0.22)',
      innerHlInk: '#FDE68A',
      innerDarkHl: true,
      vocabBg: '#202533',
      vocabInk: '#F3EFE6',
      vocabMuted: '#9BA3B4'
    },
    'reddit-flame': {
      coverBgTop: '#EB4511',
      coverBgBottom: '#C6330A',
      coverInk: '#FFFFFF',
      coverMuted: '#FFE2D6',
      coverBadgeBg: '#FFFFFF',
      coverBadgeInk: '#C6330A',
      coverHlBg: 'rgba(255,255,255,0.22)',
      coverHlInk: '#FEF08A',
      coverDarkHl: true,
      coverCardBg: '#FFFFFF',
      coverCardInk: '#18181B',
      coverCardMuted: '#6B7280',
      innerBg: '#F7F4EF',
      innerCardBg: '#FFFFFF',
      innerCardBorder: '#EB4511',
      innerBorderWidth: 2,
      innerInk: '#18181B',
      innerMuted: '#6B7280',
      accent: '#EB4511',
      innerHlBg: 'rgba(255,138,101,0.25)',
      innerHlInk: '#18181B',
      innerDarkHl: false,
      vocabBg: '#F4EFEA',
      vocabInk: '#18181B',
      vocabMuted: '#6B7280'
    }
  };

  function resolveDeckPreset(name) {
    return DECK_PRESETS[name] || DECK_PRESETS['quora-editorial'];
  }

  function deckMasthead(platform) {
    const clean = (platform || 'Quora').trim() || 'Quora';
    if (clean.toLowerCase() === 'quora') return 'Q · QUORA DIGEST';
    if (clean.toLowerCase() === 'reddit') return 'R · REDDIT DIGEST';
    return `${clean.charAt(0).toUpperCase()} · ${clean.toUpperCase()} DIGEST`;
  }

  function drawDeckRuns(context, runs, startX, y, fontSize, inkColor, hlBg, hlInk, darkCapsule, strokeWidth = 0) {
    const drawText = (text, tx, ty) => {
      if (strokeWidth > 0) {
        context.save();
        context.lineJoin = 'round';
        context.miterLimit = 2;
        context.lineWidth = strokeWidth;
        context.strokeStyle = context.fillStyle;
        context.strokeText(text, tx, ty);
        context.restore();
      }
      context.fillText(text, tx, ty);
    };
    const padX = strokeWidth > 0 ? 6 : 4;
    let x = startX;
    for (const run of runs) {
      const width = context.measureText(run.text).width;
      if (run.highlight) {
        if (darkCapsule && x > startX) x += padX;
        context.fillStyle = hlBg;
        if (darkCapsule) {
          fillRoundedRect(
            context,
            x - padX,
            y - (strokeWidth > 0 ? 4 : 3),
            width + padX * 2,
            Math.round(fontSize * (strokeWidth > 0 ? 1.18 : 1.16)),
            Math.round(fontSize * 0.22)
          );
          context.fillStyle = hlInk;
        } else {
          fillRoundedRect(
            context,
            x - padX,
            y + Math.round(fontSize * 0.44),
            width + padX * 2,
            Math.round(fontSize * 0.58),
            6
          );
          context.fillStyle = inkColor;
        }
        drawText(run.text, x, y);
        x += width + (darkCapsule ? padX : 0);
      } else {
        context.fillStyle = inkColor;
        drawText(run.text, x, y);
        x += width;
      }
    }
  }

  function wrapParagraphs(context, text, maxWidth, fontSize, lineHeight, paragraphGap, parseHighlights = true) {
    setFont(context, fontSize);
    const items = [];
    let height = 0;
    let needGap = false;
    for (const rawLine of (text || '').split(/\r\n|\r|\n/u)) {
      const line = rawLine.trim();
      if (!line) {
        needGap = items.length > 0;
        continue;
      }
      if (needGap) height += paragraphGap;
      needGap = false;
      for (const runs of wrapRuns(context, line, maxWidth, parseHighlights)) {
        items.push({ runs, yOffset: height });
        height += lineHeight;
      }
    }
    return { fontSize, lineHeight, items, height };
  }

  function fitParagraphs(context, text, maxWidth, sizes, maxHeight, lineRatio, gapRatio, parseHighlights = true) {
    if (!(text || '').trim()) return { fontSize: sizes[0], lineHeight: Math.round(sizes[0] * lineRatio), items: [], height: 0 };
    let fitted = null;
    for (const size of sizes) {
      const lineH = Math.round(size * lineRatio);
      const gap = Math.round(size * gapRatio);
      fitted = wrapParagraphs(context, text, maxWidth, size, lineH, gap, parseHighlights);
      if (fitted.height <= maxHeight) return fitted;
    }
    const { fontSize, lineHeight, items } = fitted;
    const kept = items.filter(row => row.yOffset + lineHeight <= maxHeight);
    if (!kept.length && items.length) kept.push(items[0]);
    if (kept.length < items.length && kept.length) {
      const last = kept[kept.length - 1];
      const runs = last.runs.map(r => ({ ...r }));
      if (runs.length) {
        runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/u, '') + '…';
      }
      kept[kept.length - 1] = { ...last, runs };
    }
    const height = kept.length ? kept[kept.length - 1].yOffset + lineHeight : 0;
    return { fontSize, lineHeight, items: kept, height };
  }

  function measureVocabLayout(context, vocabList, maxWidth, compact = false) {
    if (!Array.isArray(vocabList) || vocabList.length === 0) return { rows: [], height: 0, compact };
    const fontSize = compact ? 24 : 28;
    const stepH = compact ? 32 : 40;
    const itemGap = compact ? 5 : 8;
    setFont(context, fontSize);
    const rows = [];
    let height = compact ? 52 : 66;
    for (const item of vocabList.slice(0, 3)) {
      const text = item.meaning ? `${item.phrase} — ${item.meaning}` : item.phrase;
      const wrapped = wrap(context, text, maxWidth - 48);
      for (const line of wrapped) {
        rows.push({ line, yOffset: height });
        height += stepH;
      }
      height += itemGap;
    }
    height += compact ? 12 : 18;
    return { rows, height, compact };
  }

  function drawVocabBox(context, vocabLayout, preset, x, y, width) {
    if (!vocabLayout.rows.length) return;
    const compact = Boolean(vocabLayout.compact);
    context.fillStyle = preset.vocabBg;
    fillRoundedRect(context, x, y, width, vocabLayout.height, 18);
    setFont(context, compact ? 20 : 22);
    context.fillStyle = preset.accent;
    context.fillText('EXPRESSION NOTE · 地道表达', x + 24, y + (compact ? 16 : 22));
    setFont(context, compact ? 24 : 28);
    context.fillStyle = preset.vocabInk;
    for (const row of vocabLayout.rows) {
      context.fillText(row.line, x + 24, y + row.yOffset);
    }
  }

  function drawCardShadowRect(context, x, y, width, height, radius, fill, borderColor, borderWidth = 1.5) {
    context.save();
    context.shadowColor = 'rgba(0, 0, 0, 0.14)';
    context.shadowBlur = 32;
    context.shadowOffsetY = 10;
    context.fillStyle = fill;
    fillRoundedRect(context, x, y, width, height, radius);
    context.restore();
    if (borderColor && borderWidth > 0) {
      context.save();
      context.strokeStyle = borderColor;
      context.lineWidth = borderWidth;
      context.beginPath();
      if (typeof context.roundRect === 'function') {
        context.roundRect(x, y, width, height, radius);
      } else {
        context.rect(x, y, width, height);
      }
      context.stroke();
      context.restore();
    }
  }

  function drawUpvoteIcon(context, x, y, size, color) {
    context.save();
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x + size / 2, y);
    context.lineTo(x + size, y + size * 0.85);
    context.lineTo(x, y + size * 0.85);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCommentIcon(context, x, y, size, color) {
    context.save();
    context.strokeStyle = color;
    context.lineWidth = 2.2;
    context.beginPath();
    const h = size * 0.72;
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, size, h, 4);
    } else {
      context.rect(x, y, size, h);
    }
    context.stroke();
    context.beginPath();
    context.moveTo(x + size * 0.25, y + h);
    context.lineTo(x + size * 0.22, y + size * 0.96);
    context.lineTo(x + size * 0.52, y + h);
    context.stroke();
    context.restore();
  }

  async function decodeImageBlob(blob) {
    if (!blob || !blob.size) throw new Error('图片内容为空。');
    if (typeof globalThis.createImageBitmap === 'function') {
      const bmp = await globalThis.createImageBitmap(blob);
      return {
        source: bmp,
        width: bmp.width,
        height: bmp.height,
        close() {
          if (typeof bmp.close === 'function') bmp.close();
        }
      };
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('无法解码图片。'));
        el.src = url;
      });
      return {
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        close() {
          URL.revokeObjectURL(url);
        }
      };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  }

  async function fetchImageWithTimeout(url, timeoutMs = 10000) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        mode: 'cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct && !ct.startsWith('image/') && !ct.includes('octet-stream')) {
        throw new Error('非图片响应');
      }
      const blob = await res.blob();
      if (!blob || blob.size < 64) throw new Error('图片体积异常');
      return blob;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function loadDeckImage(src, imageFile = null) {
    if (imageFile && typeof imageFile.size === 'number' && imageFile.size > 0) {
      return decodeImageBlob(imageFile);
    }
    const clean = typeof src === 'string' ? src.trim() : '';
    if (!clean) return null;
    if (clean.startsWith('data:image/') || clean.startsWith('blob:')) {
      const res = await fetch(clean);
      return decodeImageBlob(await res.blob());
    }
    if (/^https?:\/\//iu.test(clean)) {
      const candidates = [
        clean,
        `https://wsrv.nl/?url=${encodeURIComponent(clean)}&w=1600&we`,
        `https://images.weserv.nl/?url=${encodeURIComponent(clean)}&w=1600&we`
      ];
      let lastErr;
      for (const candidate of candidates) {
        try {
          const blob = await fetchImageWithTimeout(candidate, 10000);
          return await decodeImageBlob(blob);
        } catch (err) {
          lastErr = err;
        }
      }
      throw new Error(
        `配图加载失败（${clean.slice(0, 56)}…）：目标站点限制了跨域访问，请在原帖将图片转为 data:image/... Base64 或直接上传本地图片文件。`,
        { cause: lastErr }
      );
    }
    throw new Error('配图地址须为有效的 https:// 链接、data:image/... Base64 或本地上传文件。');
  }

  function measureEditorialImage(context, img, slotW, minBoxH, maxTotalH, caption = '') {
    if (!img || !img.width || !img.height) return null;
    const cleanCaption = (caption || '').trim();
    let captionLines = [];
    if (cleanCaption) {
      setFont(context, 22);
      captionLines = wrap(context, `▲ ${cleanCaption}`, slotW - 12).slice(0, 2);
    }
    const captionH = captionLines.length ? 10 + captionLines.length * 30 : 0;
    const maxBoxH = Math.max(140, maxTotalH - captionH);
    const effMinH = Math.min(minBoxH, maxBoxH);

    const iw = img.width;
    const ih = img.height;
    const aspect = iw / Math.max(1, ih);
    let boxH;
    let mode;
    if (aspect > 2.4) {
      const naturalH = Math.round(slotW / aspect);
      boxH = Math.max(effMinH, Math.min(maxBoxH, naturalH + 28));
      mode = 'contain-matte';
    } else if (aspect >= 1.26) {
      const naturalH = Math.round(slotW / aspect);
      boxH = Math.max(effMinH, Math.min(maxBoxH, naturalH));
      mode = naturalH <= boxH * 1.14 ? 'cover' : 'contain-matte';
    } else if (aspect >= 0.42) {
      const naturalH = Math.round((slotW * 0.88) / aspect);
      boxH = Math.max(effMinH, Math.min(maxBoxH, naturalH));
      mode = 'contain-matte';
    } else {
      boxH = maxBoxH;
      mode = 'top-crop-matte';
    }

    return {
      img,
      slotW,
      boxH,
      mode,
      captionLines,
      totalH: boxH + captionH
    };
  }

  function drawEditorialImage(context, layout, preset, x, y, mutedColor = null, borderColor = null) {
    if (!layout || !layout.img) return 0;
    const { img, slotW, boxH, mode, captionLines } = layout;
    const iw = img.width;
    const ih = img.height;
    const radius = 18;

    context.save();
    context.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in context) context.imageSmoothingQuality = 'high';
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, slotW, boxH, radius);
    } else {
      context.rect(x, y, slotW, boxH);
    }
    context.clip();

    context.fillStyle = preset.vocabBg;
    context.fillRect(x, y, slotW, boxH);

    if (mode === 'cover') {
      const scale = Math.max(slotW / iw, boxH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x + (slotW - dw) / 2;
      const dy = y + (boxH - dh) / 2;
      context.drawImage(img.source, dx, dy, dw, dh);
    } else {
      context.save();
      const bgScale = Math.max((slotW + 56) / iw, (boxH + 56) / ih);
      const bgW = iw * bgScale;
      const bgH = ih * bgScale;
      if ('filter' in context) context.filter = 'blur(22px)';
      context.globalAlpha = 0.28;
      context.drawImage(img.source, x + (slotW - bgW) / 2, y + (boxH - bgH) / 2, bgW, bgH);
      context.restore();

      const cropH = mode === 'top-crop-matte' ? Math.min(ih, Math.round(iw / 0.48)) : ih;
      const padX = 14;
      const padY = 10;
      const availW = slotW - padX * 2;
      const availH = boxH - padY * 2;
      const scale = Math.min(availW / iw, availH / cropH);
      const dw = Math.round(iw * scale);
      const dh = Math.round(cropH * scale);
      const dx = Math.round(x + (slotW - dw) / 2);
      const dy = Math.round(y + (boxH - dh) / 2);

      context.save();
      context.shadowColor = 'rgba(0, 0, 0, 0.18)';
      context.shadowBlur = 18;
      context.shadowOffsetY = 4;
      context.drawImage(img.source, 0, 0, iw, cropH, dx, dy, dw, dh);
      context.restore();
    }
    context.restore();

    context.save();
    context.strokeStyle = borderColor || preset.innerCardBorder;
    context.lineWidth = 1.5;
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, slotW, boxH, radius);
    } else {
      context.rect(x, y, slotW, boxH);
    }
    context.stroke();
    context.restore();

    if (captionLines.length) {
      setFont(context, 22);
      context.fillStyle = mutedColor || preset.innerMuted;
      captionLines.forEach((line, idx) => {
        context.fillText(line, x + 4, y + boxH + 10 + idx * 30);
      });
    }
    return layout.totalH;
  }

  function drawCoverCard(context, spec, preset, coverImg = null) {
    const grad = context.createLinearGradient(0, 0, 0, CARD_H);
    grad.addColorStop(0, preset.coverBgTop);
    grad.addColorStop(1, preset.coverBgBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, CARD_W, CARD_H);

    // Top masthead + issue tag pill.
    const margin = 84;
    const innerW = CARD_W - margin * 2;
    setFont(context, 24);
    context.fillStyle = preset.coverMuted;
    context.fillText(deckMasthead(spec.platform), margin, 82);
    if (spec.issue_tag) {
      setFont(context, 22);
      const tagText = ellipsize(context, spec.issue_tag, 320);
      const tagW = context.measureText(tagText).width + 36;
      context.fillStyle = preset.coverBadgeBg;
      fillRoundedRect(context, CARD_W - margin - tagW, 74, tagW, 40, 20);
      context.fillStyle = preset.coverBadgeInk;
      context.fillText(tagText, CARD_W - margin - tagW + 18, 83);
    }
    context.fillStyle = preset.coverMuted;
    context.globalAlpha = 0.35;
    context.fillRect(margin, 134, innerW, 2);
    context.globalAlpha = 1;

    // Large Chinese headline with highlight capsules.
    const maxHeadlineRows = coverImg ? 3 : 4;
    let headlineSize = coverImg ? 62 : 68;
    let headlineRuns = [];
    for (; headlineSize >= 46; headlineSize -= 4) {
      setFont(context, headlineSize, '900', COVER_HEADLINE_FONT_STACK);
      headlineRuns = wrapRuns(context, spec.question_zh, innerW - 16, true);
      if (headlineRuns.length <= maxHeadlineRows) break;
    }
    const headlineLineH = Math.round(headlineSize * 1.38);
    const headlineStroke = Math.max(2.4, Number((headlineSize * 0.042).toFixed(1)));
    let y = 182;
    setFont(context, headlineSize, '900', COVER_HEADLINE_FONT_STACK);
    for (const runs of headlineRuns.slice(0, maxHeadlineRows)) {
      drawDeckRuns(context, runs, margin, y, headlineSize, preset.coverInk, preset.coverHlBg, preset.coverHlInk, preset.coverDarkHl, headlineStroke);
      y += headlineLineH;
    }

    // Dynamically sized prompt card vertically centered between headline and bottom footer.
    const promptPad = 46;
    const promptBodyW = innerW - promptPad * 2;
    const enLayoutFull = spec.question_en
      ? wrapParagraphs(context, spec.question_en, promptBodyW, coverImg ? 30 : 34, coverImg ? 44 : 52, 14, false)
      : { items: [], height: 0 };
    const enItems = coverImg ? enLayoutFull.items.slice(0, 3) : enLayoutFull.items;
    const enHeight = enItems.length ? (enItems[enItems.length - 1].yOffset + (coverImg ? 44 : 52)) : 0;
    const spaceTop = y + (coverImg ? 26 : 36);
    const spaceBottom = CARD_H - 136;
    const maxCoverZone = Math.max(200, spaceBottom - spaceTop - (44 + 58 + (enHeight ? enHeight + 20 : 12) + 64 + 44 + 44));
    const coverImgLayout = coverImg
      ? measureEditorialImage(
          context,
          coverImg,
          promptBodyW,
          Math.min(220, maxCoverZone),
          Math.min(360, maxCoverZone),
          spec.cover_image_caption || ''
        )
      : null;
    const imgBlockH = coverImgLayout ? coverImgLayout.totalH + 22 : 0;
    const desiredH = 44 + 58 + (enHeight ? enHeight + 22 : 16) + imgBlockH + 64 + 44 + 44;
    const promptH = Math.min(spaceBottom - spaceTop, Math.max(coverImgLayout ? 520 : 320, desiredH));
    const promptY = spaceTop + Math.max(0, Math.floor((spaceBottom - spaceTop - promptH) / 2));
    drawCardShadowRect(context, margin, promptY, innerW, promptH, 28, preset.coverCardBg, null, 0);

    // Badge + community/author inside prompt card.
    const badgeX = margin + promptPad + 18;
    const badgeY = promptY + promptPad + 18;
    context.fillStyle = preset.accent;
    context.beginPath();
    context.arc(badgeX, badgeY, 18, 0, Math.PI * 2);
    context.fill();
    setFont(context, 20);
    context.fillStyle = '#FFFFFF';
    const initial = (spec.platform || 'Q').charAt(0).toUpperCase();
    context.fillText(initial, badgeX - context.measureText(initial).width / 2, badgeY - 10);

    const who = [spec.community, spec.question_author].filter(Boolean).join(' · ') || 'VERIFIED THREAD';
    setFont(context, 24);
    context.fillStyle = preset.coverCardMuted;
    context.fillText(ellipsize(context, who, promptBodyW - 56), margin + promptPad + 50, promptY + promptPad + 6);

    const enFontSize = coverImg ? 30 : 34;
    setFont(context, enFontSize);
    const enStartY = promptY + promptPad + 64;
    const enBottomLimit = promptY + promptH - 148 - imgBlockH;
    let drawnEnBottom = enStartY;
    for (const row of enItems) {
      if (enStartY + row.yOffset + 42 > enBottomLimit) break;
      drawDeckRuns(context, row.runs, margin + promptPad, enStartY + row.yOffset, enFontSize, preset.coverCardInk, preset.innerHlBg, preset.coverCardInk, false);
      drawnEnBottom = enStartY + row.yOffset + (coverImg ? 44 : 50);
    }

    if (coverImgLayout) {
      const imgY = (enItems.length ? drawnEnBottom + 14 : enStartY);
      drawEditorialImage(context, coverImgLayout, preset, margin + promptPad, imgY, preset.coverCardMuted, preset.innerCardBorder);
    }

    // Tasteful editorial summary pill inside prompt card.
    const summaryY = promptY + promptH - 130;
    const summaryText = `精选 ${spec.answers.length} 条高赞双语回答 · 附地道表达笔记`;
    setFont(context, 22);
    const summaryW = Math.min(promptBodyW, context.measureText(summaryText).width + 32);
    context.fillStyle = preset.vocabBg;
    fillRoundedRect(context, margin + promptPad, summaryY, summaryW, 40, 12);
    context.fillStyle = preset.accent;
    context.fillText(ellipsize(context, summaryText, promptBodyW - 24), margin + promptPad + 16, summaryY + 9);

    // Real stats with Canvas-drawn vector icons (never tofu Unicode glyphs).
    const statsY = promptY + promptH - 64;
    setFont(context, 23);
    context.fillStyle = preset.coverCardMuted;
    if (spec.upvotes || spec.comments) {
      let sx = margin + promptPad;
      if (spec.upvotes) {
        drawUpvoteIcon(context, sx, statsY + 3, 18, preset.accent);
        sx += 26;
        const upStr = `${spec.upvotes} 赞`;
        context.fillStyle = preset.coverCardMuted;
        context.fillText(upStr, sx, statsY);
        sx += context.measureText(upStr).width + 28;
      }
      if (spec.comments) {
        drawCommentIcon(context, sx, statsY + 3, 20, preset.coverCardMuted);
        sx += 28;
        context.fillStyle = preset.coverCardMuted;
        context.fillText(`${spec.comments} 评`, sx, statsY);
      }
    } else {
      context.fillText('VERIFIED THREAD · 双语精读', margin + promptPad, statsY);
    }

    // Bottom swipe footer.
    setFont(context, 26);
    context.fillStyle = preset.coverMuted;
    context.fillText('双语精读 · 左滑看高赞神回复 →', margin, CARD_H - 96);
  }

  function drawInnerCardChrome(context, spec, preset, pageNum, totalPages) {
    context.fillStyle = preset.innerBg;
    context.fillRect(0, 0, CARD_W, CARD_H);

    // Thin top magazine header.
    setFont(context, 24);
    context.fillStyle = preset.innerMuted;
    const plainQuestion = spec.question_zh.replace(/\*\*([^*\n]+)\*\*/gu, '$1');
    context.fillText(ellipsize(context, plainQuestion, 760), 64, 62);
    const counter = `${String(pageNum).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
    context.fillStyle = preset.accent;
    context.fillText(counter, CARD_W - 64 - context.measureText(counter).width, 62);

    drawCardShadowRect(
      context,
      64,
      124,
      CARD_W - 128,
      CARD_H - 216,
      28,
      preset.innerCardBg,
      preset.innerCardBorder,
      preset.innerBorderWidth
    );
  }

  function drawAuthorHeader(context, answer, index, preset, suffix = '') {
    const cx = 136;
    const cy = 192;
    const color = MORANDI_AVATARS[index % MORANDI_AVATARS.length];
    context.fillStyle = color;
    context.beginPath();
    context.arc(cx, cy, 26, 0, Math.PI * 2);
    context.fill();

    const ch = (Array.from(answer.author || 'A')[0] || 'A').toUpperCase();
    setFont(context, 24);
    context.fillStyle = '#FFFFFF';
    context.fillText(ch, cx - context.measureText(ch).width / 2, cy - 12);

    setFont(context, 28);
    context.fillStyle = preset.innerInk;
    const nameText = `${answer.author}${suffix}`;
    context.fillText(ellipsize(context, nameText, 560), 178, 168);

    if (answer.meta) {
      setFont(context, 22);
      context.fillStyle = preset.innerMuted;
      context.fillText(ellipsize(context, answer.meta, 560), 178, 204);
    }

    if (answer.upvotes) {
      setFont(context, 22);
      const pillText = String(answer.upvotes);
      const pillW = context.measureText(pillText).width + 52;
      const pillX = CARD_W - 112 - pillW;
      context.fillStyle = preset.vocabBg;
      fillRoundedRect(context, pillX, 170, pillW, 40, 20);
      drawUpvoteIcon(context, pillX + 16, 182, 15, preset.accent);
      context.fillStyle = preset.accent;
      context.fillText(pillText, pillX + 37, 179);
    }
  }

  function drawClosingCard(context, spec, preset, totalPages) {
    const grad = context.createLinearGradient(0, 0, 0, CARD_H);
    grad.addColorStop(0, preset.coverBgTop);
    grad.addColorStop(1, preset.coverBgBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, CARD_W, CARD_H);

    const margin = 84;
    const innerW = CARD_W - margin * 2;
    setFont(context, 24);
    context.fillStyle = preset.coverMuted;
    context.fillText(deckMasthead(spec.platform), margin, 82);
    const counter = `${String(totalPages).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
    context.fillText(counter, CARD_W - margin - context.measureText(counter).width, 82);

    const question = spec.ending_question || '如果是你，你会怎么选？评论区聊聊';
    const qLayout = wrapParagraphs(context, question, innerW, 50, 72, 20, true);
    let y = Math.max(250, 480 - Math.floor(qLayout.height / 2));
    setFont(context, 50);
    for (const row of qLayout.items) {
      drawDeckRuns(context, row.runs, margin, y + row.yOffset, 50, preset.coverInk, preset.coverHlBg, preset.coverHlInk, preset.coverDarkHl);
    }

    const ctaY = Math.max(y + qLayout.height + 76, 860);
    const ctaTextLayout = wrapParagraphs(context, spec.cta_text, innerW - 96, 30, 46, 12, false);
    const ctaH = Math.max(210, 140 + ctaTextLayout.height);
    drawCardShadowRect(context, margin, ctaY, innerW, ctaH, 28, preset.coverCardBg, null, 0);

    setFont(context, 22);
    const badgeW = context.measureText(spec.cta_badge).width + 36;
    context.fillStyle = preset.accent;
    fillRoundedRect(context, margin + 48, ctaY + 42, badgeW, 40, 20);
    context.fillStyle = '#FFFFFF';
    context.fillText(spec.cta_badge, margin + 66, ctaY + 51);

    setFont(context, 30);
    for (const row of ctaTextLayout.items) {
      drawDeckRuns(context, row.runs, margin + 48, ctaY + 104 + row.yOffset, 30, preset.coverCardInk, preset.innerHlBg, preset.coverCardInk, false);
    }
  }

  async function renderThreadDeck(spec, onProgress = () => {}) {
    const preset = resolveDeckPreset(spec.preset);
    const textPieces = [
      spec.platform, spec.community, spec.issue_tag, spec.question_zh, spec.question_en,
      spec.question_author, spec.cover_image_caption, spec.ending_question, spec.cta_badge, spec.cta_text,
      '双语精读左滑看高赞神回复中文精译地道表达原帖配图左滑看双语全文'
    ];
    for (const answer of spec.answers) {
      textPieces.push(answer.author, answer.meta, answer.en, answer.zh, answer.image_caption);
      for (const item of answer.vocab || []) textPieces.push(item.phrase, item.meaning);
    }
    const fontSample = Array.from(new Set(Array.from(textPieces.filter(Boolean).join('')))).join('');
    await Promise.all([
      document.fonts.load('42px "Quora CJK"', fontSample),
      document.fonts.load('900 68px "Quora CJK Heavy"', fontSample).catch(() => []),
    ]);
    onProgress(5);

    const [coverImg, answerImgs] = await Promise.all([
      loadDeckImage(spec.cover_image || '', spec.coverImageFile || null),
      Promise.all(spec.answers.map(ans => loadDeckImage(ans.image || '', ans.imageFile || null)))
    ]);
    onProgress(12);

    try {
      const [surface, context] = canvas(CARD_W, CARD_H);
      const cardInnerW = CARD_W - 224; // 64 card margin + 48 inner pad on each side
      const plan = [{ type: 'cover', duration: coverImg ? 3.5 : 3.0 }];
      const cardLabels = ['封面'];

      spec.answers.forEach((answer, answerIndex) => {
        const ansImg = answerImgs[answerIndex] || null;
        const caption = answer.image_caption || '';
        const enLayout = answer.en
          ? wrapParagraphs(context, answer.en, cardInnerW - 36, 36, 54, 14, true)
          : { fontSize: 36, lineHeight: 54, items: [], height: 0 };
        const zhLayout = answer.zh
          ? wrapParagraphs(context, answer.zh, cardInnerW - 6, 42, 66, 18, true)
          : { fontSize: 42, lineHeight: 66, items: [], height: 0 };
        const vocabLayout = measureVocabLayout(context, answer.vocab, cardInnerW, false);
        const totalTextH =
          enLayout.height +
          (enLayout.height && zhLayout.height ? 44 : 0) +
          zhLayout.height +
          (vocabLayout.height ? 24 + vocabLayout.height : 0);

        const enPlainLen = Array.from(String(answer.en || '').replace(/\*\*([^*\n]+)\*\*/gu, '$1')).length;
        const zhPlainLen = Array.from(String(answer.zh || '').replace(/\*\*([^*\n]+)\*\*/gu, '$1')).length;
        const textChars = enPlainLen + zhPlainLen;

        const buildFittedEn = (imgLayoutOpt = null, vocabOpt = vocabLayout) => {
          const imgH = imgLayoutOpt ? imgLayoutOpt.totalH + 24 : 0;
          const vocabH = vocabOpt.height ? vocabOpt.height + 24 : 0;
          const enBudget = Math.max(240, 960 - imgH - vocabH);
          return fitParagraphs(context, answer.en, cardInnerW - 36, [36, 33, 30, 28, 25], enBudget, 1.48, 0.38, true);
        };
        const buildFittedZh = (maxH = 980) =>
          fitParagraphs(context, answer.zh, cardInnerW - 6, [42, 38, 34, 30, 27], maxH, 1.54, 0.42, true);

        if (!ansImg) {
          if (totalTextH <= 980) {
            const dur = Math.min(7.5, Math.max(4.5, Number((4.2 + textChars / 90).toFixed(2))));
            plan.push({ type: 'bilingual', answer, answerIndex, enLayout, zhLayout, vocabLayout, duration: dur });
            cardLabels.push(`回答 ${answerIndex + 1}`);
          } else {
            const fittedEn = buildFittedEn();
            const fittedZh = buildFittedZh();
            let enVocab = vocabLayout;
            let zhVocab = { rows: [], height: 0, compact: false };
            if (fittedEn.height > 660 && vocabLayout.rows.length && fittedZh.items.length && fittedZh.height + 26 + vocabLayout.height <= 980) {
              enVocab = { rows: [], height: 0, compact: false };
              zhVocab = vocabLayout;
            }
            const balancedEn = enVocab.rows.length ? fittedEn : buildFittedEn(null, enVocab);
            if (balancedEn.items.length || enVocab.rows.length) {
              const enDur = Math.min(7.5, Math.max(4.5, Number((4.2 + enPlainLen / 110).toFixed(2))));
              plan.push({ type: 'en', answer, answerIndex, enLayout: balancedEn, vocabLayout: enVocab, duration: enDur });
              cardLabels.push(`回答 ${answerIndex + 1} (EN)`);
            }
            if (fittedZh.items.length) {
              const zhDur = Math.min(7.5, Math.max(4.5, Number((4.2 + zhPlainLen / 70).toFixed(2))));
              plan.push({ type: 'zh', answer, answerIndex, zhLayout: fittedZh, vocabLayout: zhVocab, duration: zhDur });
              cardLabels.push(`回答 ${answerIndex + 1} (ZH)`);
            }
          }
          return;
        }

        // Answer contains an image:
        // 1) Try standard 1-card (Text + Image below text + Vocab)
        const availImgStd = 1010 - totalTextH - 22;
        if (availImgStd >= 220) {
          const imgStd = measureEditorialImage(context, ansImg, cardInnerW, 185, Math.min(460, availImgStd), caption);
          if (imgStd && imgStd.totalH <= availImgStd) {
            const dur = Math.min(8.5, Math.max(5.2, Number((5.0 + textChars / 90).toFixed(2))));
            plan.push({ type: 'bilingual', answer, answerIndex, imgLayout: imgStd, enLayout, zhLayout, vocabLayout, duration: dur });
            cardLabels.push(`回答 ${answerIndex + 1}`);
            return;
          }
        }

        // 2) Smart Compact 1-card (keeps Hook answers[0] + image + vocab together on 1 screen)
        if (enPlainLen <= 340 && zhPlainLen <= 130) {
          const compactVocab = measureVocabLayout(context, answer.vocab, cardInnerW, true);
          for (const tier of [{ en: 32, zh: 37 }, { en: 29, zh: 34 }]) {
            const enTry = answer.en
              ? wrapParagraphs(context, answer.en, cardInnerW - 36, tier.en, Math.round(tier.en * 1.44), Math.round(tier.en * 0.34), true)
              : { fontSize: tier.en, lineHeight: Math.round(tier.en * 1.44), items: [], height: 0 };
            const zhTry = answer.zh
              ? wrapParagraphs(context, answer.zh, cardInnerW - 6, tier.zh, Math.round(tier.zh * 1.48), Math.round(tier.zh * 0.36), true)
              : { fontSize: tier.zh, lineHeight: Math.round(tier.zh * 1.48), items: [], height: 0 };
            const divH = enTry.items.length && zhTry.items.length ? 32 : 0;
            const compactTextH = enTry.height + divH + zhTry.height + (compactVocab.height ? 20 + compactVocab.height : 0);
            const availCompactImg = 1015 - compactTextH - 18;
            if (availCompactImg >= 200) {
              const imgCompact = measureEditorialImage(context, ansImg, cardInnerW, 175, Math.min(420, availCompactImg), caption);
              if (imgCompact && imgCompact.totalH <= availCompactImg) {
                const dur = Math.min(8.5, Math.max(5.5, Number((5.2 + textChars / 90).toFixed(2))));
                plan.push({
                  type: 'bilingual', answer, answerIndex,
                  imgLayout: imgCompact, enLayout: enTry, zhLayout: zhTry, vocabLayout: compactVocab,
                  divH, duration: dur
                });
                cardLabels.push(`回答 ${answerIndex + 1}`);
                return;
              }
            }
          }
        }

        // 3) 2-card split filling empty lower half of ZH card (Card A: EN+Vocab, Card B: ZH + Image below ZH)
        let zhForSplit = zhLayout;
        let availImgOnZh = 1010 - zhForSplit.height - 24;
        if (availImgOnZh < 240 && zhPlainLen <= 220 && answer.zh) {
          const zhCompact = wrapParagraphs(context, answer.zh, cardInnerW - 6, 38, 56, 14, true);
          if (1010 - zhCompact.height - 24 >= 240) {
            zhForSplit = zhCompact;
            availImgOnZh = 1010 - zhForSplit.height - 24;
          }
        }
        if (availImgOnZh >= 220 && zhForSplit.items.length) {
          const imgOnZh = measureEditorialImage(context, ansImg, cardInnerW, 195, Math.min(580, availImgOnZh), caption);
          if (imgOnZh && imgOnZh.totalH <= availImgOnZh) {
            const fittedEn = buildFittedEn();
            if (fittedEn.items.length || vocabLayout.rows.length) {
              const enDur = Math.min(7.5, Math.max(4.5, Number((4.2 + enPlainLen / 110).toFixed(2))));
              plan.push({ type: 'en', answer, answerIndex, enLayout: fittedEn, vocabLayout, duration: enDur });
              cardLabels.push(`回答 ${answerIndex + 1} (EN)`);
            }
            const zhDur = Math.min(8.5, Math.max(5.2, Number((4.8 + zhPlainLen / 70).toFixed(2))));
            plan.push({ type: 'zh', answer, answerIndex, zhLayout: zhForSplit, imgLayout: imgOnZh, duration: zhDur });
            cardLabels.push(`回答 ${answerIndex + 1} (ZH)`);
            return;
          }
        }

        // 4) 2-card split putting image below EN on Card A if EN card has >= 220px spare room
        const enCardOverhead = enLayout.height + (vocabLayout.height ? 24 + vocabLayout.height : 0);
        const availImgOnEn = 950 - enCardOverhead - 22;
        if (availImgOnEn >= 220 && (enLayout.items.length || vocabLayout.rows.length)) {
          const imgOnEn = measureEditorialImage(context, ansImg, cardInnerW, 195, Math.min(460, availImgOnEn), caption);
          if (imgOnEn && imgOnEn.totalH <= availImgOnEn) {
            const enDur = Math.min(8.5, Math.max(5.2, Number((5.0 + enPlainLen / 110).toFixed(2))));
            plan.push({ type: 'en', answer, answerIndex, imgLayout: imgOnEn, enLayout: buildFittedEn(imgOnEn), vocabLayout, duration: enDur });
            cardLabels.push(`回答 ${answerIndex + 1} (EN)`);
            const fittedZh = buildFittedZh();
            if (fittedZh.items.length) {
              const zhDur = Math.min(7.5, Math.max(4.5, Number((4.2 + zhPlainLen / 70).toFixed(2))));
              plan.push({ type: 'zh', answer, answerIndex, zhLayout: fittedZh, duration: zhDur });
              cardLabels.push(`回答 ${answerIndex + 1} (ZH)`);
            }
            return;
          }
        }

        // 5) Showcase 3-card fallback (Card A: Hero Image up to 860px, Card B: EN+Vocab, Card C: ZH)
        const imgShowcase = measureEditorialImage(context, ansImg, cardInnerW, 440, 860, caption);
        plan.push({ type: 'image', answer, answerIndex, imgLayout: imgShowcase, duration: 4.5 });
        cardLabels.push(`回答 ${answerIndex + 1} (配图)`);
        const fittedEn = buildFittedEn();
        const fittedZh = buildFittedZh();
        let enVocab = vocabLayout;
        let zhVocab = { rows: [], height: 0, compact: false };
        if (fittedEn.height > 660 && vocabLayout.rows.length && fittedZh.items.length && fittedZh.height + 26 + vocabLayout.height <= 980) {
          enVocab = { rows: [], height: 0, compact: false };
          zhVocab = vocabLayout;
        }
        const balancedEn = enVocab.rows.length ? fittedEn : buildFittedEn(null, enVocab);
        if (balancedEn.items.length || enVocab.rows.length) {
          const enDur = Math.min(7.5, Math.max(4.5, Number((4.2 + enPlainLen / 110).toFixed(2))));
          plan.push({ type: 'en', answer, answerIndex, enLayout: balancedEn, vocabLayout: enVocab, duration: enDur });
          cardLabels.push(`回答 ${answerIndex + 1} (EN)`);
        }
        if (fittedZh.items.length) {
          const zhDur = Math.min(7.5, Math.max(4.5, Number((4.2 + zhPlainLen / 70).toFixed(2))));
          plan.push({ type: 'zh', answer, answerIndex, zhLayout: fittedZh, vocabLayout: zhVocab, duration: zhDur });
          cardLabels.push(`回答 ${answerIndex + 1} (ZH)`);
        }
      });

      plan.push({ type: 'closing', duration: 3.5 });
      cardLabels.push('互动尾卡');

      const cards = [];
      const cardDurations = [];
      const totalPages = plan.length;
      for (let i = 0; i < totalPages; i++) {
        const item = plan[i];
        if (item.type === 'cover') {
          drawCoverCard(context, spec, preset, coverImg);
        } else if (item.type === 'closing') {
          drawClosingCard(context, spec, preset, totalPages);
        } else {
          drawInnerCardChrome(context, spec, preset, i + 1, totalPages);
          const suffix = item.type === 'zh' ? ' · 中文精译' : item.type === 'image' ? ' · 原帖配图' : '';
          drawAuthorHeader(context, item.answer, item.answerIndex, preset, suffix);
          let y = 266;
          if (item.type === 'image' && item.imgLayout) {
            const availH = 1272 - y - 34;
            const imgY = y + Math.max(0, Math.floor((availH - item.imgLayout.totalH) / 2));
            drawEditorialImage(context, item.imgLayout, preset, 112, imgY, preset.innerMuted, preset.innerCardBorder);
            setFont(context, 23);
            context.fillStyle = preset.accent;
            const cue = '∨ 左滑看双语全文';
            context.fillText(cue, CARD_W - 112 - context.measureText(cue).width, 1296);
          } else {
            const hasEn = Boolean(item.enLayout?.items.length);
            const hasZh = Boolean(item.zhLayout?.items.length);
            const divH = item.divH ?? (item.type === 'bilingual' && hasEn && hasZh ? 44 : 0);
            const occupiedH =
              (hasEn ? item.enLayout.height : 0) +
              divH +
              (hasZh ? item.zhLayout.height : 0) +
              (item.imgLayout ? item.imgLayout.totalH + 22 : 0) +
              (item.vocabLayout?.rows.length ? item.vocabLayout.height + 24 : 0);
            if (occupiedH > 0 && occupiedH < 720) {
              y += Math.min(64, Math.round((800 - occupiedH) * 0.20));
            }

            if (hasEn) {
              const enSize = item.enLayout.fontSize || 36;
              context.fillStyle = preset.accent;
              fillRoundedRect(context, 112, y + 6, 4, Math.max(24, item.enLayout.height - 16), 2);
              setFont(context, enSize);
              for (const row of item.enLayout.items) {
                drawDeckRuns(context, row.runs, 138, y + row.yOffset, enSize, preset.innerInk, preset.innerHlBg, preset.innerHlInk, preset.innerDarkHl);
              }
              y += item.enLayout.height;
            }
            if (divH > 0) {
              context.fillStyle = preset.innerCardBorder;
              context.fillRect(112, y + Math.round(divH * 0.42), cardInnerW, 1.5);
              y += divH;
            }
            if (hasZh) {
              const zhSize = item.zhLayout.fontSize || 42;
              setFont(context, zhSize);
              for (const row of item.zhLayout.items) {
                drawDeckRuns(context, row.runs, 112, y + row.yOffset, zhSize, preset.innerInk, preset.innerHlBg, preset.innerHlInk, preset.innerDarkHl);
              }
              y += item.zhLayout.height;
            }
            if (item.imgLayout) {
              y += 22;
              const drawnH = drawEditorialImage(context, item.imgLayout, preset, 112, y, preset.innerMuted, preset.innerCardBorder);
              y += drawnH;
            }
            if (item.vocabLayout?.rows.length) {
              const vocabLimit = item.type === 'en' ? 1264 : 1296;
              const vocabY = Math.min(y + 24, vocabLimit - item.vocabLayout.height);
              drawVocabBox(context, item.vocabLayout, preset, 112, vocabY, cardInnerW);
            }
            if (item.type === 'en') {
              setFont(context, 23);
              context.fillStyle = preset.accent;
              const cue = '∨ 左滑看中文精译';
              context.fillText(cue, CARD_W - 112 - context.measureText(cue).width, 1296);
            }
          }
        }
        cards.push(await makeCover(surface));
        cardDurations.push(item.duration);
        onProgress(12 + Math.round(88 * (i + 1) / totalPages));
        await nextTask();
      }

      return { cards, cardLabels, cardDurations, cover: cards[0] };
    } finally {
      if (coverImg && typeof coverImg.close === 'function') coverImg.close();
      for (const img of answerImgs) {
        if (img && typeof img.close === 'function') img.close();
      }
    }
  }

  async function renderThreadVideo(spec, cardBlobs, onProgress = () => {}) {
    if (!Array.isArray(cardBlobs) || cardBlobs.length === 0) {
      throw new Error('请先生成双语杂志卡片。');
    }
    if (!window.Mp4Muxer) throw new Error('MP4 封装组件未加载，请刷新页面。');

    onProgress(0);
    const config = await videoConfig();
    const durations = cardBlobs.map((_, idx) => {
      if (Array.isArray(spec.cardDurations) && Number.isFinite(spec.cardDurations[idx])) {
        return spec.cardDurations[idx];
      }
      if (idx === 0) return 3.0;
      if (idx === cardBlobs.length - 1) return 3.5;
      return 5.0;
    });
    const totalSeconds = durations.reduce((acc, d) => acc + d, 0);
    const seconds = Math.max(6, Math.min(900, Math.round(totalSeconds)));
    const frameCount = seconds * FPS;

    const fontSample = Array.from(new Set(Array.from(`${deckMasthead(spec.platform)}${spec.issue_tag || ''}0123456789/`))).join('');
    await document.fonts.load('26px "Quora CJK"', fontSample);
    onProgress(5);

    let audio;
    if (spec.music === 'builtin') audio = await builtinAudio(seconds);
    if (spec.music === 'upload') audio = await uploadAudio(spec.audioFile, seconds, spec);
    onProgress(12);

    const bitmaps = await Promise.all(
      cardBlobs.map(blob => (typeof globalThis.createImageBitmap === 'function' ? globalThis.createImageBitmap(blob) : Promise.resolve(blob)))
    );

    const preset = resolveDeckPreset(spec.preset);
    const [surface, context] = canvas(WIDTH, HEIGHT);
    const cardW = 940;
    const cardH = Math.round(cardW * CARD_H / CARD_W);
    const cardX = Math.round((WIDTH - cardW) / 2);
    const cardY = 300;
    const transitionSec = 0.35;

    // Normalize segment cumulative end times to exact `seconds`.
    const scaleFactor = seconds / totalSeconds;
    const ends = [];
    let cursor = 0;
    for (let i = 0; i < durations.length; i++) {
      cursor += durations[i] * scaleFactor;
      ends.push(cursor);
    }
    ends[ends.length - 1] = seconds;

    const paint = frame => {
      const t = frame / FPS;
      let seg = ends.findIndex(end => t < end);
      if (seg < 0) seg = ends.length - 1;
      const segStart = seg === 0 ? 0 : ends[seg - 1];
      const segEnd = ends[seg];
      const remaining = segEnd - t;
      const blend = seg < bitmaps.length - 1 && remaining < transitionSec
        ? 1 - Math.max(0, remaining / transitionSec)
        : 0;

      // Preset-matched vignette backdrop.
      const bgGrad = context.createLinearGradient(0, 0, 0, HEIGHT);
      bgGrad.addColorStop(0, preset.coverBgTop);
      bgGrad.addColorStop(1, preset.coverBgBottom);
      context.fillStyle = bgGrad;
      context.fillRect(0, 0, WIDTH, HEIGHT);

      const vig = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, 220, WIDTH / 2, HEIGHT / 2, 1100);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.38)');
      context.fillStyle = vig;
      context.fillRect(0, 0, WIDTH, HEIGHT);

      // Top masthead.
      setFont(context, 26);
      context.fillStyle = preset.coverMuted;
      context.fillText(deckMasthead(spec.platform), cardX, 156);
      if (spec.issue_tag) {
        const tag = ellipsize(context, spec.issue_tag, 360);
        context.fillText(tag, cardX + cardW - context.measureText(tag).width, 156);
      }

      // Centered 3:4 card with shadow and cross-fade.
      context.save();
      context.shadowColor = 'rgba(0, 0, 0, 0.36)';
      context.shadowBlur = 40;
      context.shadowOffsetY = 16;
      context.globalAlpha = 1 - blend;
      context.drawImage(bitmaps[seg], cardX, cardY, cardW, cardH);
      context.restore();
      if (blend > 0 && bitmaps[seg + 1]) {
        context.save();
        context.globalAlpha = blend;
        context.drawImage(bitmaps[seg + 1], cardX, cardY, cardW, cardH);
        context.restore();
      }

      // Bottom reading progress bar + page indicator.
      const barY = cardY + cardH + 54;
      context.save();
      context.globalAlpha = 0.25;
      context.fillStyle = preset.coverMuted;
      fillRoundedRect(context, cardX, barY, cardW, 6, 3);
      context.restore();
      const progressW = Math.round(cardW * Math.min(1, frame / Math.max(1, frameCount - 1)));
      if (progressW > 0) {
        context.fillStyle = preset.coverBadgeBg;
        fillRoundedRect(context, cardX, barY, progressW, 6, 3);
      }
      setFont(context, 24);
      context.fillStyle = preset.coverMuted;
      const pageStr = `${String(seg + 1).padStart(2, '0')} / ${String(bitmaps.length).padStart(2, '0')}`;
      context.fillText(pageStr, cardX + cardW - context.measureText(pageStr).width, barY + 24);
    };

    try {
      const video = await encodeVideoLoop({
        config,
        surface,
        frameCount,
        paint,
        audio,
        onProgress,
        progressStart: 12,
        progressSpan: 85
      });
      onProgress(100);
      return { video, seconds };
    } finally {
      for (const bmp of bitmaps) {
        if (bmp && typeof bmp.close === 'function') bmp.close();
      }
    }
  }

  window.QuoraRenderer = { render, renderThreadDeck, renderThreadVideo, DECK_PRESETS };
})();
