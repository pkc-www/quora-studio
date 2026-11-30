"use strict";

(() => {
  const kinds = ["中文摘要编译", "全文翻译", "原创"];
  const musicOptions = ["builtin", "none", "upload"];
  const draftKey = "quora-studio-draft-v1";
  const example = {
    title: "为什么散步时更容易想到好点子？",
    text: "当我们盯着屏幕努力寻找答案时，注意力往往会停在同一个地方。\n\n散步给大脑留出一段空白。路边的声音、树影和街景偶尔让人分心，也会让原本无关的想法在脑海里碰到一起。\n\n下次卡住时，不妨先走十分钟。回到桌前，写下路上想到的第一个问题。",
    kind: "原创",
    music: "builtin"
  };

  const codePointLength = (value) => Array.from(value).length;
  const maxAudioBytes = 100 * 1024 * 1024;

  function textField(value, label, limit, required = false) {
    if (value == null && !required) return "";
    if (typeof value !== "string" || (required && !value.trim())) {
      throw new Error(`请填写${label}。`);
    }
    if (codePointLength(value) > limit) throw new Error(`${label}最多 ${limit} 字。`);
    return value.trim().replace(/\r\n?/g, "\n");
  }

  function autoDuration(text) {
    const units = codePointLength(text.replace(/\s/gu, ""));
    return Math.max(15, Math.min(900, Math.ceil(units / 5.5) + 5));
  }

  function normalize(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new Error("请提供包含标题和文案的对象。");
    }
    const title = textField(input.title, "标题", 100, true);
    const text = textField(input.text, "中文文案", 5000, true);
    const author = textField(input.author, "原作者", 160);
    let url = textField(input.url, "原文链接", 2048);
    if (url) {
      let address;
      try { address = new URL(url); } catch { throw new Error("请填写有效的原文链接。"); }
      if (!["https:", "http:"].includes(address.protocol) || address.username || address.password) {
        throw new Error("原文链接须为有效的 HTTPS 或 HTTP 链接。");
      }
      url = address.href;
    }
    const kind = input.kind ?? "中文摘要编译";
    if (!kinds.includes(kind)) throw new Error(`文案类型须为${kinds.join("、")}之一。`);
    const music = input.music ?? "builtin";
    if (!musicOptions.includes(music)) throw new Error("背景音乐设置须为 builtin、none 或 upload。");
    const requestedDuration = input.duration ?? 0;
    if (requestedDuration !== 0 &&
        (!Number.isInteger(requestedDuration) || requestedDuration < 15 || requestedDuration > 180)) {
      throw new Error("视频时长须为 15 到 180 秒的整数，或用 0 自动估算。");
    }
    const audioFile = input.audioFile;
    if (music === "upload" && (!(audioFile instanceof Blob) || !audioFile.size)) {
      throw new Error("请提供非空的音频文件。");
    }
    if (music === "upload" && audioFile.size > maxAudioBytes) {
      throw new Error("上传音乐最多 100 MB。");
    }
    let evidence;
    if (input.evidence !== undefined) {
      if (!input.evidence || typeof input.evidence !== "object" || Array.isArray(input.evidence)) {
        throw new Error("来源证据须为 JSON 对象。");
      }
      try {
        const json = JSON.stringify(input.evidence);
        if (new TextEncoder().encode(json).length > 8192) throw new Error();
        evidence = JSON.parse(json);
        if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) throw new Error();
      } catch {
        throw new Error("来源证据须可转为 JSON 对象，大小不能超过 8 KB。");
      }
    }
    return { title, text, author, url, kind, music, audioFile, evidence,
      duration: requestedDuration || autoDuration(text) };
  }

  function markdownText(value) {
    return value.replace(/[\\`*_{}\[\]()#+.!<>|]/gu, "\\$&");
  }

  async function generate(input, { onProgress } = {}) {
    const spec = normalize(input);
    if (!window.QuoraRenderer || !window.JSZip) {
      throw new Error("视频生成组件未加载，请刷新页面后重试。");
    }

    const report = (percent) => {
      if (typeof onProgress === "function") onProgress(percent);
    };
    report(0);
    const { video, cover, seconds } = await window.QuoraRenderer.render(spec, (percent) => {
      report(Math.min(94, Math.max(0, Number(percent) || 0) * 0.94));
    });
    const copy = new Blob([`${spec.title}\n\n${spec.text}\n`], { type: "text/plain;charset=utf-8" });
    const authorLabel = spec.kind === "原创" ? "作者" : "原作者";
    const author = markdownText(spec.author.replace(/\s+/gu, " "));
    const notesText = [
      `# ${markdownText(spec.title.replace(/\s+/gu, " "))}`, "",
      `- 文案类型：${spec.kind}`,
      `- 视频时长：${seconds} 秒`,
      ...(spec.author ? [`- ${authorLabel}：${author}`] : []),
      ...(spec.url ? [`- 原文：<${spec.url}>`] : []), "",
      "## 发布正文", "",
      markdownText(spec.text), "",
      ...(author ? [authorLabel + "：" + author, ""] : []),
      ...(spec.url ? ["原文：<" + spec.url + ">", ""] : []),
      "## 发布文件", "",
      "- final.mp4 · 竖屏视频",
      "- cover.png · 封面",
      "- copy.txt · 中文文案",
      "- source.json · 来源信息", ""
    ].join("\n");
    const notes = new Blob([notesText], { type: "text/markdown;charset=utf-8" });
    const source = {
      title: spec.title,
      author: spec.author,
      url: spec.url,
      kind: spec.kind,
      ...(spec.evidence === undefined ? {} : { evidence: spec.evidence })
    };

    const zip = new window.JSZip();
    zip.file("final.mp4", await video.arrayBuffer());
    zip.file("cover.png", await cover.arrayBuffer());
    zip.file("copy.txt", await copy.text());
    zip.file("publish.md", notesText);
    zip.file("source.json", JSON.stringify(source, null, 2) + "\n");
    const kit = await zip.generateAsync({ type: "blob" }, ({ percent }) => report(94 + percent * 0.05));
    report(100);
    return { video, cover, copy, notes, kit, seconds };
  }

  window.QuoraStudio = Object.freeze({ generate });

  const byId = (id) => document.getElementById(id);
  const form = byId("studio-form");
  if (!form) return;
  const fields = { title: byId("title"), text: byId("copy"), author: byId("author"),
    url: byId("url"), kind: byId("kind"), music: byId("music"), duration: byId("duration") };
  const status = byId("status");
  const progress = byId("progress");
  const preview = byId("preview");
  const player = byId("player");
  const downloads = byId("downloads");
  const downloadIds = { kit: "download-kit", video: "download-video", cover: "download-cover",
    copy: "download-copy", notes: "download-notes" };
  let objectUrls = [];
  let generating = false;

  function readFields() {
    const input = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
    return { ...input, duration: input.duration === "" ? 0 : Number(input.duration) };
  }

  function fillFields(input) {
    for (const [key, field] of Object.entries(fields)) {
      if (Object.hasOwn(input, key)) field.value = input[key] || "";
    }
  }

  function refresh() {
    const { title, text, duration, music } = readFields();
    byId("count").textContent = `${codePointLength(text)} / 5000 字`;
    byId("estimate").textContent = duration ? "" : `自动估算约 ${autoDuration(text)} 秒`;
    byId("preview-title").textContent = title.trim() || "视频标题";
    byId("preview-copy").textContent = text.trim() || "文案将以浅色文字从下向上滚动。";
    byId("upload-row").hidden = music !== "upload";
    byId("music-file").required = music === "upload";
  }

  function saveDraft() {
    try {
      localStorage.setItem(draftKey, JSON.stringify(readFields()));
      byId("draft-status").textContent = "草稿已保存在当前浏览器";
    } catch {
      byId("draft-status").textContent = "当前浏览器无法保存草稿";
    }
  }

  function clearResult() {
    if (downloads.hidden) return;
    downloads.hidden = true;
    status.textContent = "";
    status.classList.remove("error");
    player.pause();
    player.removeAttribute("src");
    player.load();
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    objectUrls = [];
    for (const id of Object.values(downloadIds)) byId(id).removeAttribute("href");
  }

  function showDraftPreview() {
    clearResult();
    player.hidden = true;
    preview.hidden = false;
    byId("preview-label").textContent = "排版预览";
  }

  try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (draft && typeof draft === "object") {
      fillFields(draft);
      byId("source").open = Boolean(draft.author || draft.url || draft.kind !== kinds[0]);
    }
  } catch {
    byId("draft-status").textContent = "当前浏览器无法读取草稿";
  }
  refresh();

  form.addEventListener("invalid", (event) => {
    const section = event.target.closest("details");
    if (section) section.open = true;
  }, true);

  form.addEventListener("input", () => {
    refresh();
    saveDraft();
    showDraftPreview();
  });
  byId("sample").addEventListener("click", () => {
    fillFields({ ...example, duration: 0, url: "", author: "" });
    byId("source").open = true;
    refresh();
    saveDraft();
    showDraftPreview();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (generating) return;
    generating = true;
    const input = { ...readFields(), audioFile: byId("music-file").files[0] };
    const fieldset = byId("studio-fields");
    fieldset.disabled = true;
    showDraftPreview();
    status.classList.remove("error");
    status.textContent = "正在生成...";
    progress.hidden = false;
    progress.value = 0;
    try {
      const result = await generate(input, { onProgress: (percent) => { progress.value = percent; } });
      for (const [key, id] of Object.entries(downloadIds)) {
        const url = URL.createObjectURL(result[key]);
        objectUrls.push(url);
        byId(id).href = url;
      }
      player.src = byId("download-video").href;
      player.hidden = false;
      preview.hidden = true;
      byId("preview-label").textContent = "成片预览";
      downloads.hidden = false;
      status.textContent = `已生成 ${result.seconds} 秒的视频和发布包。`;
    } catch (error) {
      status.classList.add("error");
      status.textContent = error.message || "生成失败，请检查设置后重试。";
    } finally {
      progress.hidden = true;
      fieldset.disabled = false;
      generating = false;
    }
  });
})();

