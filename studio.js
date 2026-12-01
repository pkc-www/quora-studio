"use strict";

(() => {
  const kinds = ["爆款二创改写", "神回复卡点", "中文摘要编译", "全文翻译", "原创"];
  const musicOptions = ["builtin", "none", "upload"];
  const themes = ["night", "paper", "obsidian"];
  const fontSizes = ["small", "medium", "large"];
  const bgModes = ["solid", "dynamic"];
  const musicVolumes = ["0.4", "0.65", "0.85", "1"];
  const draftKey = "quora-studio-draft-v1";
  const example = {
    title: "经理让我把“多余的话”全删掉，结果公司亏惨了",
    text: "入职第三天，新来的主管当众划掉了我报告里的所有风险提示。\n\n他说客户只看结果，**不要写这些“扫兴的废话”**。\n\n我照做了。但真正离谱的是两周后——\n\n合同按他的版本签完，**对方法务直接按隐藏条款索赔了双倍违约金**，而那行风险提示原本就在我被删掉的第二页。\n\n换作是你，会留好修改记录自保，还是当场拍桌不干？",
    kind: "原创",
    music: "builtin",
    musicStart: 0,
    musicVolume: 0.65,
    theme: "night",
    fontSize: "medium",
    bgMode: "dynamic"
  };

  const stripHighlightMarkers = (value) => value.replace(/\*\*([^*\n]+)\*\*/g, "$1");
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
    const units = codePointLength(stripHighlightMarkers(text).replace(/\s/gu, ""));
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
    const theme = input.theme ?? "night";
    if (!themes.includes(theme)) throw new Error("排版主题须为 night、paper 或 obsidian。");
    const fontSize = input.fontSize ?? "medium";
    if (!fontSizes.includes(fontSize)) throw new Error("正文字号须为 small、medium 或 large。");
    const bgMode = input.bgMode ?? "solid";
    if (!bgModes.includes(bgMode)) throw new Error("背景质感须为 solid 或 dynamic。");
    const rawMusicStart = input.musicStart ?? 0;
    if (typeof rawMusicStart === "boolean" || typeof rawMusicStart !== "number" ||
        !Number.isFinite(rawMusicStart) || rawMusicStart < 0 || rawMusicStart > 3600) {
      throw new Error("音乐起始秒数须为 0 到 3600 之间的数字。");
    }
    const musicStart = Math.round(rawMusicStart * 100) / 100;
    const rawMusicVolume = input.musicVolume ?? 0.65;
    if (typeof rawMusicVolume === "boolean" || typeof rawMusicVolume !== "number" ||
        !Number.isFinite(rawMusicVolume) || rawMusicVolume < 0.1 || rawMusicVolume > 1.0) {
      throw new Error("背景音乐音量须为 0.1 到 1.0 之间的数字。");
    }
    const musicVolume = Math.round(rawMusicVolume * 100) / 100;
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
    return { title, text, author, url, kind, music, musicStart, musicVolume, theme, fontSize, bgMode,
      audioFile, evidence, duration: requestedDuration || autoDuration(text) };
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
    zip.file("final.mp4", video, { compression: "STORE" });
    zip.file("cover.png", cover, { compression: "STORE" });
    zip.file("copy.txt", copy, { compression: "DEFLATE" });
    zip.file("publish.md", notesText, { compression: "DEFLATE" });
    zip.file("source.json", JSON.stringify(source, null, 2) + "\n", { compression: "DEFLATE" });
    const kit = await zip.generateAsync({ type: "blob" }, ({ percent }) => report(94 + percent * 0.05));
    report(100);
    return { video, cover, copy, notes, kit, seconds };
  }

  const GUIDE = [
    "【Quora Studio 短视频爆款文案与参数规范（Muse Bot 必读）】",
    "",
    "1. 推荐生成参数（Pages 与本地工作台通用）：",
    "   - 文案类型 (kind)：优先选「爆款二创改写」或「神回复卡点」（保留原作者立场与事实边界，不编造原文没有的数据或场景）。",
    "   - 视觉主题 (theme)：默认「night」（深色夜读）；背景质感 (bgMode / bg_mode)：推荐「dynamic」（动态呼吸光影）。",
    "   - 正文字号 (fontSize / font_size)：默认「medium」；配乐 (music / music_mode)：可上传自定义音乐/MP4 音轨或选「builtin」，musicStart 默认 0，musicVolume 默认 0.65。",
    "",
    "2. 7 大高张力选题方向：",
    "   - 爽文反击、行业内幕、离奇经历、神回复、职场成长、海外见闻、冷知识。",
    "",
    "3. 高完播叙事结构：",
    "   - 首句 ≤ 28 字黄金 3 秒冲突/结果钩子（直接切入冲突或反差，禁用“某某在 Quora 回忆”）。",
    "   - 第一人称口语短句，每段 1–2 句（约 15–45 字），段间空一行（\\n\\n）。",
    "   - 转折处埋入微钩子；结尾禁用“这提醒我们/我们要学会”说教，必须停在二选一或强代入感站队提问。",
    "",
    "4. **金句荧光高亮** 三段式写法（2–4 处，每处严格 8–22 个汉字）：",
    "   - ① 首段（黄金 3 秒钩子）：高亮最反常的结果、代价或冲突核心。",
    "   - ② 中段（情绪骤变 / 反转卡点）：高亮局势逆转或反击最犀利的一句。",
    "   - ③ 尾声（余韵金句 / 态度转变）：高亮收束全文最有记忆点的一句。",
    "   - 4 条禁忌：严禁整段全用 **...** 包裹；严禁零碎标 2–4 字普通名词/虚词或纯背景铺垫；严禁跨换行（**不能\\n换行**）、嵌套或漏闭合 **；严禁编造原文未提及的事实。",
    "",
    "5. 正反对比示范（仅作结构参考，真实稿件须忠于原文）：",
    "   - ❌ 平淡摘要：Tom S 在 Quora 回忆面试了六轮，开场前去了趟洗手间两分钟，回来后对方态度变冷并结束了面试。这提醒我们面试前要管好时间。",
    "   - ✅ 爆款高亮：",
    "     连过六轮高管面试，**我却因为中途去了趟洗手间，眼睁睁看着到手的职位飞了**。",
    "     **可等我推门回来，对方的态度肉眼可见地冷了下来**，没聊几句就草草送客。",
    "     从那以后，只要轮到我面试别人，**开场第一句话永远是问对方要不要先歇口气**。",
    "     换作你在终面现场突然内急，会选择硬憋到底，还是坦然提出？"
  ].join("\n");

  window.QuoraStudio = Object.freeze({ generate, GUIDE });

  const byId = (id) => document.getElementById(id);
  const botPromptEl = byId("bot-prompt-text");
  if (botPromptEl) botPromptEl.textContent = GUIDE;
  const copyBotBtn = byId("copy-bot-prompt");
  if (copyBotBtn) {
    copyBotBtn.addEventListener("click", async () => {
      const copyStatus = byId("copy-bot-status");
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(GUIDE);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied && typeof document.execCommand === "function") {
        const area = document.createElement("textarea");
        area.value = GUIDE;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.append(area);
        area.select();
        try {
          copied = document.execCommand("copy");
        } catch {
          copied = false;
        }
        area.remove();
      }
      if (copyStatus) {
        copyStatus.textContent = copied
          ? "已复制完整 Muse Bot 提示词。"
          : "当前环境不支持自动剪贴板，请直接读取或打开完整网页指南复制。";
      }
    });
  }

  const form = byId("studio-form");
  if (!form) return;
  const fields = { title: byId("title"), text: byId("copy"), author: byId("author"),
    url: byId("url"), kind: byId("kind"), music: byId("music"), duration: byId("duration"),
    theme: byId("theme"), fontSize: byId("font-size"), bgMode: byId("bg-mode"),
    musicStart: byId("music-start"), musicVolume: byId("music-volume") };
  const status = byId("status");
  const progress = byId("progress");
  const preview = byId("preview");
  const phone = preview.closest(".phone");
  const player = byId("player");
  const musicPreview = byId("music-preview");
  const musicFileInput = byId("music-file");
  const downloads = byId("downloads");
  const downloadIds = { kit: "download-kit", video: "download-video", cover: "download-cover",
    copy: "download-copy", notes: "download-notes" };
  const defaultFilenames = { kit: "publish-kit.zip", video: "final.mp4", cover: "cover.png",
    copy: "copy.txt", notes: "publish.md" };
  let objectUrls = [];
  let musicPreviewUrl = null;
  let generating = false;

  function safeSlug(title) {
    const clean = (title || "").trim()
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[.-]+|[.-]+$/g, "");
    return Array.from(clean).slice(0, 40).join("");
  }

  function readFields() {
    const input = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
    return {
      ...input,
      duration: input.duration === "" ? 0 : Number(input.duration),
      musicStart: input.musicStart === "" ? 0 : Number(input.musicStart),
      musicVolume: input.musicVolume === "" ? 0.65 : Number(input.musicVolume)
    };
  }

  function fillFields(input) {
    for (const [key, field] of Object.entries(fields)) {
      if (!Object.hasOwn(input, key)) continue;
      if (key === "theme") field.value = themes.includes(input[key]) ? input[key] : "night";
      else if (key === "fontSize") field.value = fontSizes.includes(input[key]) ? input[key] : "medium";
      else if (key === "bgMode") field.value = bgModes.includes(input[key]) ? input[key] : "solid";
      else if (key === "musicStart") {
        const val = Number(input[key]);
        field.value = Number.isFinite(val) && val >= 0 && val <= 3600 ? String(val) : "0";
      } else if (key === "musicVolume") {
        const val = String(input[key]);
        field.value = musicVolumes.includes(val) ? val : "0.65";
      } else {
        field.value = input[key] || "";
      }
    }
  }

  function renderHighlightedPreview(container, text) {
    container.textContent = "";
    const source = text.trim() || "文案将以浅色文字从下向上滚动。";
    const regex = /\*\*([^*\n]+)\*\*/g;
    let lastIndex = 0;
    let match;
    while ((match = regex.exec(source)) !== null) {
      if (match.index > lastIndex) {
        container.appendChild(document.createTextNode(source.slice(lastIndex, match.index)));
      }
      const mark = document.createElement("mark");
      mark.className = "hl";
      mark.textContent = match[1];
      container.appendChild(mark);
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < source.length) {
      container.appendChild(document.createTextNode(source.slice(lastIndex)));
    }
  }

  function refresh() {
    const { title, text, duration, music, theme, fontSize, bgMode } = readFields();
    byId("count").textContent = `${codePointLength(stripHighlightMarkers(text))} / 5000 字`;
    byId("estimate").textContent = duration ? "" : `自动估算约 ${autoDuration(text)} 秒`;
    byId("preview-title").textContent = title.trim() || "视频标题";
    renderHighlightedPreview(byId("preview-copy"), text);
    const activeTheme = themes.includes(theme) ? theme : "night";
    const activeFontSize = fontSizes.includes(fontSize) ? fontSize : "medium";
    const activeBgMode = bgModes.includes(bgMode) ? bgMode : "solid";
    preview.dataset.theme = activeTheme;
    preview.dataset.fontSize = activeFontSize;
    preview.dataset.bgMode = activeBgMode;
    if (phone) phone.dataset.theme = activeTheme;
    byId("upload-row").hidden = music !== "upload";
    musicFileInput.required = music === "upload";
    if (music !== "upload" && musicPreview) musicPreview.pause();
  }

  function syncMusicPreview() {
    if (!musicPreview) return;
    if (musicPreviewUrl) {
      URL.revokeObjectURL(musicPreviewUrl);
      musicPreviewUrl = null;
    }
    const file = musicFileInput?.files?.[0];
    if (file) {
      musicPreviewUrl = URL.createObjectURL(file);
      musicPreview.src = musicPreviewUrl;
      musicPreview.hidden = false;
    } else {
      musicPreview.pause();
      musicPreview.removeAttribute("src");
      musicPreview.load();
      musicPreview.hidden = true;
    }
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
  musicFileInput?.addEventListener("change", () => {
    syncMusicPreview();
  });
  byId("music-use-current")?.addEventListener("click", () => {
    if (!musicPreview) return;
    fields.musicStart.value = String(Number((musicPreview.currentTime || 0).toFixed(1)));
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
      const slug = safeSlug(input.title);
      for (const [key, id] of Object.entries(downloadIds)) {
        const url = URL.createObjectURL(result[key]);
        objectUrls.push(url);
        const link = byId(id);
        link.href = url;
        link.download = slug ? `${slug}-${defaultFilenames[key]}` : defaultFilenames[key];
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

