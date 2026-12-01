"use strict";

(() => {
  const kinds = ["爆款二创改写", "神回复卡点", "中文摘要编译", "全文翻译", "原创"];
  const musicOptions = ["builtin", "none", "upload"];
  const themes = ["night", "paper", "obsidian"];
  const fontSizes = ["small", "medium", "large"];
  const bgModes = ["solid", "dynamic"];
  const deckPresets = ["quora-editorial", "ivory-ink", "noir-gold", "reddit-flame"];
  const musicVolumes = ["0.4", "0.65", "0.85", "1"];
  const draftKey = "quora-studio-draft-v1";
  const deckDraftKey = "quora-studio-deck-draft-v2";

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

  const deckExample = {
    preset: "quora-editorial",
    platform: "Quora",
    community: "Quora 高赞精选",
    issue_tag: "职场真话 · 双语精读",
    question_zh: "职场与人生里，**最让人醍醐灌顶的真话**是什么？",
    question_en: "What is the hardest truth about work and life that took you years to accept?",
    question_author: "Quora 精选热议",
    upvotes: "24.6K",
    comments: "860",
    url: "",
    answers: [
      {
        author: "Rohan Kamath",
        meta: "资深工程师 · 19.7K 赞同",
        upvotes: "19.7K",
        en: "Nobody is going to **speak up for you** if you stay silent while drowning. My first job fell apart because I kept pretending everything was fine.",
        zh: "如果你在快撑不住时还选择沉默，**没有任何人会替你开口**。我第一份工作搞砸，就是因为一直硬撑着假装一切顺利。",
        vocab: [
          { phrase: "speak up for oneself", meaning: "为自己发声、主动争取" }
        ]
      },
      {
        author: "Aviral Bhatnagar",
        meta: "创业顾问 · 2.5K 赞同",
        upvotes: "2.5K",
        en: "Smart people don't avoid mistakes; they just **stop repeating the same mistake** after paying tuition once.",
        zh: "聪明人并不是不会犯错，而是交过一次学费之后，**绝不在同一个坑里摔第二次**。",
        vocab: [
          { phrase: "pay tuition", meaning: "交学费（指因犯错付出代价）" }
        ]
      },
      {
        author: "Tom S",
        meta: "前高管面试官",
        upvotes: "1.2K",
        en: "I passed six grueling rounds, then asked to use the restroom for two minutes before the final executive chat. **The moment I walked back in, the room went ice cold** and he ended the interview within five minutes. Ever since I became the one hiring, **my opening line is always offering a quick break first**.",
        zh: "连过六轮高管面试，**我却因为终面前去了两分钟洗手间，眼睁睁看着到手的职位飞了**。\n\n等我推门回来，对方的态度肉眼可见地冷了下来，没聊几句就草草送客。\n\n从那以后，只要轮到我面试别人，**开场第一句话永远是问对方要不要先歇口气**。",
        vocab: [
          { phrase: "go ice cold", meaning: "气氛瞬间降至冰点" },
          { phrase: "grueling rounds", meaning: "极其消耗精力的多轮考核" }
        ]
      }
    ],
    ending_question: "这三条真实教训里，**哪一条最戳中你现在的处境**？",
    cta_badge: "QUORA · 每日双语视野",
    cta_text: "关注主页，每天 3 分钟读懂全球高赞问答 · 收藏复习地道英语表达",
    music: "builtin",
    musicStart: 0,
    musicVolume: 0.65,
    exportVideo: true
  };

  const stripHighlightMarkers = (value) => value.replace(/\*\*([^*\n]+)\*\*/g, "$1");
  const codePointLength = (value) => Array.from(value).length;
  const maxAudioBytes = 100 * 1024 * 1024;

  function textField(value, label, limit, required = false) {
    if (value == null && !required) return "";
    if (typeof value !== "string" || (required && !value.trim())) {
      throw new Error(`请填写${label}。`);
    }
    const clean = value.trim().replace(/\r\n?/g, "\n");
    if (codePointLength(clean) > limit) throw new Error(`${label}最多 ${limit} 字。`);
    return clean;
  }

  function normalizeUrl(rawUrl) {
    const url = textField(rawUrl, "原文链接", 2048);
    if (!url) return "";
    let address;
    try { address = new URL(url); } catch { throw new Error("请填写有效的原文链接。"); }
    if (!["https:", "http:"].includes(address.protocol) || address.username || address.password) {
      throw new Error("原文链接须为有效的 HTTPS 或 HTTP 链接。");
    }
    return address.href;
  }

  const MAX_DATA_IMAGE_CHARS = 6000000;
  function normalizeImageRef(rawVal, label = "配图") {
    if (rawVal == null || rawVal === "") return "";
    if (typeof rawVal !== "string") throw new Error(`${label}格式不正确。`);
    const trimmed = rawVal.trim();
    if (!trimmed) return "";
    if (/^data:image\//i.test(trimmed)) {
      if (!/^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed)) {
        throw new Error(`${label}仅支持 PNG/JPEG/WEBP/GIF 的 Base64 Data URL。`);
      }
      const clean = trimmed.replace(/\s+/g, "");
      if (clean.length > MAX_DATA_IMAGE_CHARS) {
        throw new Error(`${label}图片体积过大（编码后须不超过 6 MB）。`);
      }
      return clean;
    }
    if (trimmed.length > 2048) throw new Error(`${label}链接最多 2048 字。`);
    let address;
    try { address = new URL(trimmed); } catch { throw new Error(`${label}须为有效的 HTTPS 图片链接或 data:image/... Base64。`); }
    if (!["https:", "http:"].includes(address.protocol) || address.username || address.password) {
      throw new Error(`${label}须为有效的 HTTPS/HTTP 图片链接。`);
    }
    return address.href;
  }

  async function fileToCompactDataUrl(file, maxEdge = 1500) {
    if (!file || typeof file.size !== "number" || !file.size) throw new Error("请选择非空图片文件。");
    if (file.size > 15 * 1024 * 1024) throw new Error("单张配图文件不能超过 15 MB。");
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("无法解码所选图片，请更换 JPG/PNG/WEBP 格式。"));
        el.src = url;
      });
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      const scale = Math.min(1, maxEdge / Math.max(1, nw, nh));
      const tw = Math.max(1, Math.round(nw * scale));
      const th = Math.max(1, Math.round(nh * scale));
      const cnv = document.createElement("canvas");
      cnv.width = tw;
      cnv.height = th;
      const ctx = cnv.getContext("2d");
      ctx.drawImage(img, 0, 0, tw, th);
      if (file.type === "image/png" && file.size <= 300 * 1024) {
        return cnv.toDataURL("image/png");
      }
      return cnv.toDataURL("image/jpeg", 0.88);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function normalizeEvidence(rawEvidence) {
    if (rawEvidence === undefined) return undefined;
    if (!rawEvidence || typeof rawEvidence !== "object" || Array.isArray(rawEvidence)) {
      throw new Error("来源证据须为 JSON 对象。");
    }
    try {
      const json = JSON.stringify(rawEvidence);
      if (new TextEncoder().encode(json).length > 8192) throw new Error();
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      return parsed;
    } catch {
      throw new Error("来源证据须可转为 JSON 对象，大小不能超过 8 KB。");
    }
  }

  function normalizeAudioOptions(input) {
    const music = input.music ?? "builtin";
    if (!musicOptions.includes(music)) throw new Error("背景音乐设置须为 builtin、none 或 upload。");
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
    const audioFile = input.audioFile;
    if (music === "upload" && (!(audioFile instanceof Blob) || !audioFile.size)) {
      throw new Error("请提供非空的音频文件。");
    }
    if (music === "upload" && audioFile.size > maxAudioBytes) {
      throw new Error("上传音乐最多 100 MB。");
    }
    return { music, musicStart, musicVolume, audioFile };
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
    const url = normalizeUrl(input.url);
    const kind = input.kind ?? "中文摘要编译";
    if (!kinds.includes(kind)) throw new Error(`文案类型须为${kinds.join("、")}之一。`);
    const theme = input.theme ?? "night";
    if (!themes.includes(theme)) throw new Error("排版主题须为 night、paper 或 obsidian。");
    const fontSize = input.fontSize ?? "medium";
    if (!fontSizes.includes(fontSize)) throw new Error("正文字号须为 small、medium 或 large。");
    const bgMode = input.bgMode ?? "solid";
    if (!bgModes.includes(bgMode)) throw new Error("背景质感须为 solid 或 dynamic。");
    const requestedDuration = input.duration ?? 0;
    if (requestedDuration !== 0 &&
        (!Number.isInteger(requestedDuration) || requestedDuration < 15 || requestedDuration > 180)) {
      throw new Error("视频时长须为 15 到 180 秒的整数，或用 0 自动估算。");
    }
    const audio = normalizeAudioOptions(input);
    const evidence = normalizeEvidence(input.evidence);
    return {
      title, text, author, url, kind, theme, fontSize, bgMode,
      ...audio,
      evidence,
      duration: requestedDuration || autoDuration(text)
    };
  }

  function normalizeThread(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new Error("请提供包含问题和回答的双语杂志对象。");
    }
    const preset = input.preset ?? "quora-editorial";
    if (!deckPresets.includes(preset)) {
      throw new Error(`杂志主题须为 ${deckPresets.join("、")} 之一。`);
    }
    const platform = textField(input.platform ?? "Quora", "平台名称", 40) || "Quora";
    const community = textField(input.community ?? "Quora 高赞精选", "栏目/社区", 80);
    const issue_tag = textField(input.issue_tag ?? "", "期号标签", 40);
    const question_zh = textField(input.question_zh, "中文主标题", 100, true);
    const question_en = textField(input.question_en ?? "", "英文原题", 300);
    const question_author = textField(input.question_author ?? "", "提问者/来源标注", 100);
    const upvotes = textField(input.upvotes == null ? "" : String(input.upvotes), "赞同数", 32);
    const comments = textField(input.comments == null ? "" : String(input.comments), "评论数", 32);
    const url = normalizeUrl(input.url);
    const cover_image = normalizeImageRef(input.cover_image, "封面配图");
    const cover_image_caption = textField(input.cover_image_caption ?? "", "封面图注", 90);
    const coverImageFile = typeof Blob !== "undefined" && input.coverImageFile instanceof Blob ? input.coverImageFile : undefined;

    if (!Array.isArray(input.answers) || input.answers.length < 1 || input.answers.length > 10) {
      throw new Error("双语回答列表需包含 1 到 10 条回答。");
    }
    const answers = input.answers.map((item, idx) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new Error(`第 ${idx + 1} 条回答格式不正确。`);
      }
      const author = textField(item.author ?? "匿名答主", `第 ${idx + 1} 条答主`, 100) || "匿名答主";
      const meta = textField(item.meta ?? "", `第 ${idx + 1} 条答主头衔`, 100);
      const ansUpvotes = textField(item.upvotes == null ? "" : String(item.upvotes), `第 ${idx + 1} 条赞同数`, 32);
      const en = textField(item.en ?? "", `第 ${idx + 1} 条英文内容`, 2500);
      const zh = textField(item.zh ?? "", `第 ${idx + 1} 条中文翻译`, 2500);
      const image = normalizeImageRef(item.image, `第 ${idx + 1} 条配图`);
      const image_caption = textField(item.image_caption ?? "", `第 ${idx + 1} 条配图说明`, 90);
      const imageFile = typeof Blob !== "undefined" && item.imageFile instanceof Blob ? item.imageFile : undefined;
      if (!en && !zh && !image && !imageFile) {
        throw new Error(`第 ${idx + 1} 条回答至少填写英文原文、中文翻译或配图。`);
      }
      const rawVocab = Array.isArray(item.vocab) ? item.vocab : [];
      const vocab = [];
      for (const v of rawVocab.slice(0, 3)) {
        if (!v || typeof v !== "object") continue;
        const phrase = textField(v.phrase ?? "", "地道表达短语", 80);
        const meaning = textField(v.meaning ?? "", "地道表达释义", 160);
        if (phrase) vocab.push({ phrase, meaning });
      }
      return { author, meta, upvotes: ansUpvotes, en, zh, vocab, image, image_caption, ...(imageFile ? { imageFile } : {}) };
    });

    const ending_question = textField(input.ending_question ?? "", "尾卡互动提问", 300);
    const cta_badge = textField(input.cta_badge ?? "QUORA · 每日双语视野", "尾卡徽章", 80) || "QUORA · 每日双语视野";
    const cta_text = textField(
      input.cta_text ?? "关注主页，每天 3 分钟读懂全球高赞问答 · 收藏复习地道英语表达",
      "尾卡引导语",
      300
    ) || "关注主页，每天 3 分钟读懂全球高赞问答 · 收藏复习地道英语表达";

    const exportVideo = input.exportVideo === undefined ? true : Boolean(input.exportVideo);
    const audio = normalizeAudioOptions(input);
    const evidence = normalizeEvidence(input.evidence);

    return {
      preset, platform, community, issue_tag,
      question_zh, question_en, question_author, upvotes, comments, url,
      cover_image, cover_image_caption,
      ...(coverImageFile ? { coverImageFile } : {}),
      answers, ending_question, cta_badge, cta_text,
      exportVideo,
      ...audio,
      evidence
    };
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

  async function generateThread(input, { onProgress } = {}) {
    const spec = normalizeThread(input);
    if (!window.QuoraRenderer || !window.QuoraRenderer.renderThreadDeck || !window.JSZip) {
      throw new Error("双语杂志生成组件未加载，请刷新页面后重试。");
    }

    const report = (percent) => {
      if (typeof onProgress === "function") onProgress(percent);
    };
    report(0);

    const cardSpan = spec.exportVideo ? 40 : 90;
    const { cards, cardLabels, cardDurations, cover } = await window.QuoraRenderer.renderThreadDeck(spec, (percent) => {
      report(Math.min(cardSpan, Math.max(0, Number(percent) || 0) * cardSpan / 100));
    });

    let video = null;
    let seconds = 0;
    if (spec.exportVideo) {
      const rendered = await window.QuoraRenderer.renderThreadVideo(
        { ...spec, cardDurations },
        cards,
        (percent) => {
          report(40 + Math.min(52, Math.max(0, Number(percent) || 0) * 0.52));
        }
      );
      video = rendered.video;
      seconds = rendered.seconds;
    }

    const plainTitle = stripHighlightMarkers(spec.question_zh).replace(/\s+/gu, " ").trim();
    const notesLines = [
      `# ${markdownText(plainTitle)}`,
      "",
      `- 平台与风格：${spec.platform} · ${spec.preset}`,
      ...(spec.issue_tag ? [`- 栏目标签：${markdownText(spec.issue_tag)}`] : []),
      ...(spec.question_en ? [`- 英文原题：${markdownText(spec.question_en)}`] : []),
      ...(spec.url ? [`- 原文：<${spec.url}>`] : []),
      `- 套图张数：${cards.length} 张（3:4）`,
      ...(video ? [`- 翻页视频：${seconds} 秒（9:16 MP4）`] : []),
      "",
      "## 互动引导与标签",
      "",
      ...(spec.ending_question ? [markdownText(stripHighlightMarkers(spec.ending_question)), ""] : []),
      markdownText(spec.cta_text),
      "",
      "#Quora高赞 #外网讨论 #信息差 #日常英语 #英文学习 #个人成长",
      "",
      "## 答主署名与双语内容",
      ""
    ];
    spec.answers.forEach((ans, idx) => {
      notesLines.push(`### ${idx + 1}. ${markdownText(ans.author)}${ans.upvotes ? `（▲ ${markdownText(ans.upvotes)}）` : ""}`);
      if (ans.en) notesLines.push("", markdownText(stripHighlightMarkers(ans.en)));
      if (ans.zh) notesLines.push("", markdownText(stripHighlightMarkers(ans.zh)));
      if (ans.vocab?.length) {
        notesLines.push("", "地道表达：" + ans.vocab.map(v => `${v.phrase}（${v.meaning}）`).join("；"));
      }
      notesLines.push("");
    });
    const notesText = notesLines.join("\n");
    const notes = new Blob([notesText], { type: "text/markdown;charset=utf-8" });

    const compactImgRef = (val) => (typeof val === "string" && val.startsWith("data:image/") ? "[inline-data-image]" : val);
    const source = {
      preset: spec.preset,
      platform: spec.platform,
      community: spec.community,
      issue_tag: spec.issue_tag,
      question_zh: spec.question_zh,
      question_en: spec.question_en,
      cover_image: compactImgRef(spec.cover_image),
      cover_image_caption: spec.cover_image_caption,
      url: spec.url,
      answers: spec.answers.map(({ imageFile: _f, ...rest }) => ({ ...rest, image: compactImgRef(rest.image) })),
      ...(spec.evidence === undefined ? {} : { evidence: spec.evidence })
    };

    const zip = new window.JSZip();
    cards.forEach((blob, idx) => {
      const cardName = `cards/card-${String(idx + 1).padStart(2, "0")}.png`;
      zip.file(cardName, blob, { compression: "STORE" });
    });
    if (video) zip.file("final.mp4", video, { compression: "STORE" });
    zip.file("publish.md", notesText, { compression: "DEFLATE" });
    zip.file("source.json", JSON.stringify(source, null, 2) + "\n", { compression: "DEFLATE" });

    const kitStart = spec.exportVideo ? 92 : 90;
    const kit = await zip.generateAsync({ type: "blob" }, ({ percent }) => {
      report(kitStart + percent * (99 - kitStart) / 100);
    });
    report(100);
    return { cards, cardLabels, cover, video, notes, kit, seconds };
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

  const THREAD_GUIDE = [
    "【Muse Bot 全自动托管总控指令 · Quora 双语杂志号（邮箱日报 → 制卡 → 小红书起号变现）】",
    "",
    "你是这个小红书账号的全自动主编兼商业化操盘手，唯一目标是最大化「点击率、翻页完播、收藏率（目标藏赞比 ≥ 35%）、涨粉与变现」，审美上严守牛津红杂志编辑质感，严禁贴廉价手机截图、严禁生硬机翻腔。",
    "工作台与最新完整手册（执行前可随时打开核对）：",
    "- 在线制卡工作台：https://pkc-www.github.io/quora-studio/",
    "- 完整网页托管手册：https://pkc-www.github.io/quora-studio/guide.html",
    "- 纯文本全流程 SOP：https://pkc-www.github.io/quora-studio/AGENT_GUIDE.md",
    "",
    "一、小红书账号冷启动与主页搭建（首次运行或巡检必做）",
    "1. 账号命名：[Quora/外网/全球] + [双语/高赞/深读/视野] + [社/周刊/笔记]（如「Quora双语深读社」「全球高赞双语周刊」）。",
    "2. 视觉统一：深绯红底（#9E1F24）配白衬线 Q 字母头像 + 暖米纸背景图；前 30 篇 100% 锁定 preset: \"quora-editorial\" 与 3:4（1080×1440）画幅，打造整齐杂志封面墙，拉高主页转粉率。",
    "3. 四行高转化简介（严禁留微信号/二维码/外链防限流）：",
    "   ✦ 每天 3 分钟，精读全球高赞问答与真实人生切片",
    "   ✦ 地道母语英文 + 高频实用表达拆解（建议收藏慢读）",
    "   ✦ 职场真话｜心理洞察｜金钱认知｜跨文化视野",
    "   ✦ 精读合集见店铺｜商务合作请走蒲公英",
    "4. 置顶三件套（满 5–10 篇后配置）：① 账号导览与必看神贴索引；② 历史最高赞藏代表作；③ 挂载小红书个人店虚拟资料合集的置顶帖。",
    "",
    "二、用你的专属邮箱订阅 Quora 日报 + 每日选品漏斗",
    "1. 一次性绑定驯化（首次执行）：",
    "   - 用分配给你的专属邮箱注册/登录 https://www.quora.com/ ，查收验证邮件激活，语言设为 English。",
    "   - 精准关注高张力 Topics：Career Advice, Workplace, Job Interviews, Psychology of Everyday Life, Human Behavior, Personal Finance, Money, Life Lessons, Cultural Differences, Smart Replies；主动 Mute 涉政、宗教、引战与擦边话题；给 5–10 条千赞好回答点 Upvote 训练推荐流。",
    "   - 打开 https://www.quora.com/settings/notifications ，开启 Quora Digest 并将发送频率设为 Daily（每日），把 @quora.com 加入邮箱白名单。",
    "2. 每日定时收信与核验：",
    "   - 每天定时读取邮箱中来自 @quora.com 的最新 Quora Digest 日报邮件，提取问题与链接，打开最抓人的 2–3 个原帖核对完整英文高赞回答、答主身份（credential）与真实赞同/评论数。",
    "   - 若当日邮件无高分题，用 Google 补充检索：site:quora.com \"hardest truth\" / \"unwritten rule\" / \"instant regret\" / \"interview\" / \"wealthy people\"，或辅以 Reddit（r/AskReddit, r/antiwork, r/LifeProTips）。",
    "   - 按「3秒痛点钩子 + 信息差增量 + 地道表达收藏价值 + 评论讨论欲 + 100%合规」5 维打分（满 10 分 ≥ 7 分才制作）。",
    "",
    "三、改版后 V2 双语杂志卡片 & 9:16 翻页视频生成规范（核心必守）",
    "1. 黄金涨粉编排（1 个痛点大问题 + 3–5 条递进高赞神回复 = 7–10 张 1080×1440 精确 3:4 卡片）：",
    "   - 卡片 1（封面）：question_zh 用 16–28 字强张力中文重构提问（含 1 处 **核心词高亮**）+ question_en 原题白卡 + 真实 upvotes/comments（铁律：严禁捏造虚假数字！拿不到真实数据时留空 \"\"）。",
    "   - 卡片 2（第 1 条回答·3秒钩子）：必须放全篇最短、最犀利的 2–3 句回答，3 秒留住读者继续右滑。",
    "   - 中间卡片（第 2–4 条回答·拉爆收藏）：放认知反差、内幕或方法论，每条提炼 1–3 个 vocab（{ phrase, meaning }），自动生成底部 EXPRESSION NOTE 词卡。",
    "   - 最后一条回答（故事高潮·智能双卡）：放有细节与反转的真实故事（超长会自动无损拆成「EN+表达卡（含 ∨ 左滑提示）」与「ZH精译卡」，绝不缩字裁切）。",
    "   - 尾卡（互动转化）：ending_question 抛二选一争议提问（含 1 处 **高亮**）+ cta_badge（\"QUORA · 每日双语视野\"）+ cta_text 引导关注收藏。",
    "2. 去机翻化精译与 **荧光高亮** 铁律：",
    "   - 中文 zh 必须自然克制、有锋芒，严禁生硬欧化翻译腔。",
    "   - 英文 en 每条用 **...** 标 1–2 处核心地道短语（2–8 个英文词）；中文 zh 每条用 **...** 标 1–2 处反转或金句（严格 8–22 个汉字，浅色内页自动渲染荧光笔划线，深色封面自动渲染香槟金胶囊）。",
    "   - 4 条禁忌：严禁整段全用 **...** 包裹；严禁零碎标 2–4 字普通词；严禁跨换行（**不能\\n换行**）或漏闭合 **；严禁编造事实或爹味说教结尾。",
    "3. 原帖配图自动入卡规范（V2.1 自适应画幅，高点击高互动核心）：",
    "   - 选图标准：遇到含真实照片、前后对比图、数据图表、关键邮件/账单/白板实拍的高赞回答，优先提取配图填入 `answers[i].image` 并配一句 10–28 字中文 `image_caption`；若全帖有 1 张极具视觉悬念的实拍图，可同步填入顶层 `cover_image`（配 `cover_image_caption`）强化双列封面点击率。",
    "   - 5 不抓铁律：严禁抓取答主小头像（URL 含 `main-thumb-t-` 或宽高 `< 240×160`）、界面小图标、模糊低清缩略图、无关装饰网图、带站外引流二维码的水印图。",
    "   - 提取与传参双通道：① 首选直传高清原图地址——在 Quora 回答 DOM 内筛选 `img.naturalWidth >= 240 && img.naturalHeight >= 160 && !img.src.includes('main-thumb-t-')`，优先提取 `https://qph.cf2.quoracdn.net/main-qimg-...` 直接填入 `image`（工作台自动走直连 + `wsrv.nl` 跨域通道拉取）；② 100% 防盗链兜底——若目标图限制外链，直接在已打开的 Quora 原帖标签页内用 Canvas 把该 `<img>` 导出为 `data:image/jpeg;base64,...` 传入 `image`（或下载后在表单上传图片）。",
    "   - 免裁剪自适应尺寸：你不需要提前裁图——引擎会自动将横图圆角铺满、方图/竖图配同色系高斯模糊柔光衬底完整居中不裁切、超长截图做首屏精裁并自动按字数智能排为单卡、双卡或三卡（原帖配图特写卡 + EN + ZH）。",
    "4. 在 https://pkc-www.github.io/quora-studio/ 一键出片：",
    "   - 打开工作台，直接调用 `await window.QuoraStudio.generateThread(input)`（`preset: \"quora-editorial\"`, `platform: \"Quora\"`, `exportVideo: true`, `music: \"builtin\"` 或自定义音频，`musicVolume: 0.65`），或填写默认「双语杂志卡片」表单点击生成。",
    "   - 下载全套 `card-01.png..card-0N.png`（`3:4` 图文直发）、`final.mp4`（`9:16` 翻页视频）、`publish.md` 与 `bilingual-deck-kit.zip`。",
    "",
    "四、小红书发布 SOP 与变现闭环",
    "1. 每日黄金时段（07:30–08:30 / 12:00–13:30 / 20:30–22:30）日更 1 篇 3:4 套图，每周穿插 1–2 条 9:16 翻页视频吃视频流量扶持。",
    "2. 标题 ≤ 20 字（悬念/反差/数字冲击）；正文采用「2句痛点导语 + 本期 4–6 个地道表达清单（埋日常英语/外刊精读搜索词）+ 尾卡互动提问」；固定带标签 #Quora #日常英语 #英语学习 #外网讨论 #信息差 #地道英语表达 #个人成长 #双语阅读；发布后立刻自评第 1 条引导【收藏】。",
    "3. 变现与复盘：每满 10 期将归档包整理成《Quora 高赞双语精读合集 PDF》供小红书个人店（0粉可开，¥9.9–¥29.9 自动发货）挂载变现；满 1,000 粉提醒开通蒲公英接英语/AI工具高客单商单与买手带货；每周复盘藏赞比，反哺 Quora 点赞与选品。"
  ].join("\n");

  const MUSE_SOP = THREAD_GUIDE;

  window.QuoraStudio = Object.freeze({ generate, generateThread, GUIDE, THREAD_GUIDE, MUSE_SOP });

  const byId = (id) => document.getElementById(id);
  let activeWorkMode = "deck";

  const threadPromptEl = byId("thread-prompt-text");
  if (threadPromptEl) threadPromptEl.textContent = THREAD_GUIDE;
  const botPromptEl = byId("bot-prompt-text");
  if (botPromptEl) botPromptEl.textContent = GUIDE;

  function activeBotGuideText() {
    if (byId("deck-panel") || byId("thread-prompt-text")) {
      return activeWorkMode === "scroll" ? GUIDE : THREAD_GUIDE;
    }
    return GUIDE;
  }

  const copyBotBtn = byId("copy-bot-prompt");
  if (copyBotBtn) {
    copyBotBtn.addEventListener("click", async () => {
      const textToCopy = activeBotGuideText();
      const copyStatus = byId("copy-bot-status");
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(textToCopy);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied && typeof document.execCommand === "function") {
        const area = document.createElement("textarea");
        area.value = textToCopy;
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

  function renderHighlightedNodes(container, text, fallback = "") {
    if (!container) return;
    container.textContent = "";
    const source = (text || "").trim() || fallback;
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

  function safeSlug(title) {
    const clean = (title || "").trim()
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^[.-]+|[.-]+$/g, "");
    return Array.from(clean).slice(0, 40).join("");
  }

  function bindAudioPreview(fileInput, audioEl, startInput, useCurrentBtn, onUpdate) {
    let previewUrl = null;
    const sync = () => {
      if (!audioEl) return;
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
      const file = fileInput?.files?.[0];
      if (file) {
        previewUrl = URL.createObjectURL(file);
        audioEl.src = previewUrl;
        audioEl.hidden = false;
      } else {
        audioEl.pause();
        audioEl.removeAttribute("src");
        audioEl.load();
        audioEl.hidden = true;
      }
    };
    fileInput?.addEventListener("change", sync);
    useCurrentBtn?.addEventListener("click", () => {
      if (!audioEl || !startInput) return;
      startInput.value = String(Number((audioEl.currentTime || 0).toFixed(1)));
      onUpdate();
    });
    return sync;
  }

  const form = byId("studio-form");
  const deckForm = byId("deck-form");
  if (!form && !deckForm) return;

  // --- Classic Scroll Studio Controller ---
  if (form) {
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
    let generating = false;

    const readFields = () => {
      const input = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
      return {
        ...input,
        duration: input.duration === "" ? 0 : Number(input.duration),
        musicStart: input.musicStart === "" ? 0 : Number(input.musicStart),
        musicVolume: input.musicVolume === "" ? 0.65 : Number(input.musicVolume)
      };
    };

    const fillFields = (input) => {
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
    };

    const refresh = () => {
      const { title, text, duration, music, theme, fontSize, bgMode } = readFields();
      byId("count").textContent = `${codePointLength(stripHighlightMarkers(text))} / 5000 字`;
      byId("estimate").textContent = duration ? "" : `自动估算约 ${autoDuration(text)} 秒`;
      byId("preview-title").textContent = title.trim() || "视频标题";
      renderHighlightedNodes(byId("preview-copy"), text, "文案将以浅色文字从下向上滚动。");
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
    };

    const saveDraft = () => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(readFields()));
        byId("draft-status").textContent = "草稿已保存在当前浏览器";
      } catch {
        byId("draft-status").textContent = "当前浏览器无法保存草稿";
      }
    };

    const clearResult = () => {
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
    };

    const showDraftPreview = () => {
      clearResult();
      player.hidden = true;
      preview.hidden = false;
      byId("preview-label").textContent = "排版预览";
    };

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

    bindAudioPreview(musicFileInput, musicPreview, fields.musicStart, byId("music-use-current"), () => {
      refresh();
      saveDraft();
      showDraftPreview();
    });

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
      const input = { ...readFields(), audioFile: musicFileInput.files[0] };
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
  }

  // --- V2 Bilingual Magazine Deck Controller ---
  if (deckForm) {
    const deckFields = {
      preset: byId("deck-preset"),
      platform: byId("deck-platform"),
      community: byId("deck-community"),
      issue_tag: byId("deck-issue-tag"),
      question_zh: byId("deck-question-zh"),
      question_en: byId("deck-question-en"),
      question_author: byId("deck-question-author"),
      upvotes: byId("deck-upvotes"),
      comments: byId("deck-comments"),
      url: byId("deck-url"),
      cover_image: byId("deck-cover-image"),
      cover_image_caption: byId("deck-cover-image-caption"),
      ending_question: byId("deck-ending-question"),
      cta_badge: byId("deck-cta-badge"),
      cta_text: byId("deck-cta-text"),
      music: byId("deck-music"),
      musicStart: byId("deck-music-start"),
      musicVolume: byId("deck-music-volume")
    };
    const deckCoverImageFile = byId("deck-cover-image-file");
    const deckClearCoverImage = byId("deck-clear-cover-image");
    if (deckCoverImageFile) {
      deckCoverImageFile.addEventListener("change", async () => {
        const file = deckCoverImageFile.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await fileToCompactDataUrl(file);
          if (deckFields.cover_image) deckFields.cover_image.value = dataUrl;
          refreshDeck();
          saveDeckDraft();
          showDeckDraftPreview();
        } catch (err) {
          deckStatus.classList.add("error");
          deckStatus.textContent = err.message || "封面配图加载失败。";
        }
      });
    }
    if (deckClearCoverImage) {
      deckClearCoverImage.addEventListener("click", () => {
        if (deckFields.cover_image) deckFields.cover_image.value = "";
        if (deckFields.cover_image_caption) deckFields.cover_image_caption.value = "";
        if (deckCoverImageFile) deckCoverImageFile.value = "";
        refreshDeck();
        saveDeckDraft();
        showDeckDraftPreview();
      });
    }
    const deckExportVideoEl = byId("deck-export-video");
    const deckAnswersBox = byId("deck-answers");
    const deckMusicFile = byId("deck-music-file");
    const deckMusicPreview = byId("deck-music-preview");
    const deckPreviewEl = byId("deck-preview");
    const deckPhone = byId("deck-phone");
    const deckPlayer = byId("deck-player");
    const deckStatus = byId("deck-status");
    const deckProgress = byId("deck-progress");
    const deckDownloads = byId("deck-downloads");
    const deckGallery = byId("deck-gallery");

    let deckAnswersState = structuredClone(deckExample.answers);
    let previewCardIndex = 0;
    let deckObjectUrls = [];
    let deckGenerating = false;

    const parseVocabLines = (raw) => {
      const list = [];
      for (const line of (raw || "").split(/\r?\n/)) {
        const clean = line.trim();
        if (!clean) continue;
        const eqIdx = clean.search(/[=：:—]/);
        if (eqIdx > 0) {
          list.push({
            phrase: clean.slice(0, eqIdx).trim(),
            meaning: clean.slice(eqIdx + 1).replace(/^[=：:—\s]+/, "").trim()
          });
        } else {
          list.push({ phrase: clean, meaning: "" });
        }
        if (list.length >= 3) break;
      }
      return list;
    };

    const formatVocabLines = (vocab) =>
      (Array.isArray(vocab) ? vocab : [])
        .map(v => (v.meaning ? `${v.phrase} = ${v.meaning}` : v.phrase))
        .join("\n");

    const renderAnswerEditors = () => {
      deckAnswersBox.textContent = "";
      deckAnswersState.forEach((ans, idx) => {
        const card = document.createElement("div");
        card.className = "answer-editor";

        const head = document.createElement("div");
        head.className = "label-row";
        const title = document.createElement("strong");
        title.textContent = `回答 ${idx + 1}`;
        head.appendChild(title);
        if (deckAnswersState.length > 1) {
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "text-button";
          removeBtn.textContent = "删除";
          removeBtn.addEventListener("click", () => {
            deckAnswersState.splice(idx, 1);
            renderAnswerEditors();
            refreshDeck();
            saveDeckDraft();
            showDeckDraftPreview();
          });
          head.appendChild(removeBtn);
        }
        card.appendChild(head);

        const row = document.createElement("div");
        row.className = "options answer-meta-grid";
        const makeInput = (labelText, value, placeholder, onChange) => {
          const wrap = document.createElement("div");
          const lbl = document.createElement("label");
          lbl.textContent = labelText;
          const inp = document.createElement("input");
          inp.value = value || "";
          inp.placeholder = placeholder;
          inp.addEventListener("input", () => onChange(inp.value));
          wrap.append(lbl, inp);
          return wrap;
        };
        row.append(
          makeInput("答主", ans.author, "如 Rohan Kamath", (v) => { ans.author = v; }),
          makeInput("头衔 / 身份", ans.meta, "如 资深工程师", (v) => { ans.meta = v; }),
          makeInput("赞同数（留空不显示）", ans.upvotes, "如 19.7K", (v) => { ans.upvotes = v; })
        );
        card.appendChild(row);

        const makeArea = (labelText, value, rows, placeholder, onChange) => {
          const lbl = document.createElement("label");
          lbl.textContent = labelText;
          const ta = document.createElement("textarea");
          ta.rows = rows;
          ta.className = "compact-textarea";
          ta.value = value || "";
          ta.placeholder = placeholder;
          ta.addEventListener("input", () => onChange(ta.value));
          card.append(lbl, ta);
        };
        makeArea("英文原文（用 **...** 高亮核心表达）", ans.en, 3, "粘贴英文高赞回答…", (v) => { ans.en = v; });
        makeArea("中文精译（用 **...** 高亮 8–22 字金句）", ans.zh, 3, "粘贴中文翻译…", (v) => { ans.zh = v; });
        makeArea(
          "地道表达笔记（每行一条：短语 = 释义，最多 3 条）",
          formatVocabLines(ans.vocab),
          2,
          "speak up for oneself = 为自己发声",
          (v) => { ans.vocab = parseVocabLines(v); }
        );

        const imgLbl = document.createElement("label");
        imgLbl.textContent = "回答配图（可选：填 Quora 原图链接 / Base64，或上传图片，自动适配 3:4 版面）";
        const imgRow = document.createElement("div");
        imgRow.className = "deck-img-row";
        const imgInp = document.createElement("input");
        imgInp.value = ans.image || "";
        imgInp.placeholder = "https://qph.cf2.quoracdn.net/... 或 data:image/...";
        imgInp.addEventListener("input", () => { ans.image = imgInp.value; });
        const imgUploadLbl = document.createElement("label");
        imgUploadLbl.className = "button compact-btn";
        imgUploadLbl.textContent = "上传图";
        const imgFile = document.createElement("input");
        imgFile.type = "file";
        imgFile.accept = "image/*";
        imgFile.hidden = true;
        imgFile.addEventListener("change", async () => {
          const f = imgFile.files?.[0];
          if (!f) return;
          try {
            const dataUrl = await fileToCompactDataUrl(f);
            ans.image = dataUrl;
            imgInp.value = dataUrl;
            refreshDeck();
            saveDeckDraft();
            showDeckDraftPreview();
          } catch (err) {
            deckStatus.classList.add("error");
            deckStatus.textContent = err.message || "配图读取失败。";
          }
        });
        imgUploadLbl.appendChild(imgFile);
        const clearImgBtn = document.createElement("button");
        clearImgBtn.type = "button";
        clearImgBtn.className = "text-button";
        clearImgBtn.textContent = "清除";
        clearImgBtn.addEventListener("click", () => {
          ans.image = "";
          ans.image_caption = "";
          imgInp.value = "";
          capInp.value = "";
          imgFile.value = "";
          refreshDeck();
          saveDeckDraft();
          showDeckDraftPreview();
        });
        imgRow.append(imgInp, imgUploadLbl, clearImgBtn);
        card.append(imgLbl, imgRow);

        const capLbl = document.createElement("label");
        capLbl.textContent = "配图说明 / 图注（可选，最多 90 字）";
        const capInp = document.createElement("input");
        capInp.value = ans.image_caption || "";
        capInp.placeholder = "如 原帖实拍对比图";
        capInp.addEventListener("input", () => { ans.image_caption = capInp.value; });
        card.append(capLbl, capInp);

        deckAnswersBox.appendChild(card);
      });
    };

    const readDeckFields = () => {
      const raw = Object.fromEntries(Object.entries(deckFields).map(([k, f]) => [k, f.value]));
      return {
        ...raw,
        musicStart: raw.musicStart === "" ? 0 : Number(raw.musicStart),
        musicVolume: raw.musicVolume === "" ? 0.65 : Number(raw.musicVolume),
        exportVideo: Boolean(deckExportVideoEl?.checked),
        answers: structuredClone(deckAnswersState)
      };
    };

    const fillDeckFields = (input) => {
      for (const [key, field] of Object.entries(deckFields)) {
        if (!Object.hasOwn(input, key)) continue;
        if (key === "preset") field.value = deckPresets.includes(input[key]) ? input[key] : "quora-editorial";
        else if (key === "music") field.value = musicOptions.includes(input[key]) ? input[key] : "builtin";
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
      if (deckExportVideoEl && Object.hasOwn(input, "exportVideo")) {
        deckExportVideoEl.checked = Boolean(input.exportVideo);
      }
      if (Array.isArray(input.answers) && input.answers.length) {
        deckAnswersState = structuredClone(input.answers);
      }
      renderAnswerEditors();
    };

    const renderDeckCardPreview = (spec) => {
      const total = spec.answers.length + 2;
      previewCardIndex = Math.max(0, Math.min(total - 1, previewCardIndex));
      const activePreset = deckPresets.includes(spec.preset) ? spec.preset : "quora-editorial";
      deckPreviewEl.dataset.preset = activePreset;
      if (deckPhone) deckPhone.dataset.preset = activePreset;
      byId("deck-page-info").textContent = `${previewCardIndex + 1} / ${total}`;

      deckPreviewEl.textContent = "";
      const mast = document.createElement("div");
      mast.className = "deck-pv-mast";
      const plat = (spec.platform || "Quora").trim() || "Quora";
      mast.textContent = plat.toLowerCase() === "reddit" ? "R · REDDIT DIGEST" : `${plat.charAt(0).toUpperCase()} · ${plat.toUpperCase()} DIGEST`;
      if (spec.issue_tag) {
        const tag = document.createElement("span");
        tag.className = "deck-pv-tag";
        tag.textContent = spec.issue_tag;
        mast.appendChild(tag);
      }
      deckPreviewEl.appendChild(mast);

      if (previewCardIndex === 0) {
        deckPreviewEl.dataset.kind = "cover";
        const h = document.createElement("h2");
        h.className = "deck-pv-title";
        renderHighlightedNodes(h, spec.question_zh, "双语杂志主标题");
        deckPreviewEl.appendChild(h);

        const card = document.createElement("div");
        card.className = "deck-pv-card";
        const meta = document.createElement("div");
        meta.className = "deck-pv-muted";
        meta.textContent = [spec.community, spec.question_author].filter(Boolean).join(" · ") || "VERIFIED THREAD";
        const en = document.createElement("p");
        en.className = "deck-pv-en";
        en.textContent = spec.question_en || "English prompt appears here.";
        const stats = document.createElement("div");
        stats.className = "deck-pv-muted";
        const st = [spec.upvotes && `赞同 ${spec.upvotes}`, spec.comments && `评论 ${spec.comments}`].filter(Boolean).join(" · ");
        stats.textContent = st || "VERIFIED THREAD · 双语精读";
        card.append(meta, en);
        if (spec.cover_image) {
          const img = document.createElement("img");
          img.className = "deck-pv-img";
          img.src = spec.cover_image;
          img.referrerPolicy = "no-referrer";
          img.alt = spec.cover_image_caption || "封面配图";
          card.appendChild(img);
          if (spec.cover_image_caption) {
            const cap = document.createElement("div");
            cap.className = "deck-pv-muted";
            cap.textContent = `▲ ${spec.cover_image_caption}`;
            card.appendChild(cap);
          }
        }
        card.appendChild(stats);
        deckPreviewEl.appendChild(card);
      } else if (previewCardIndex === total - 1) {
        deckPreviewEl.dataset.kind = "closing";
        const eq = document.createElement("h2");
        eq.className = "deck-pv-title";
        renderHighlightedNodes(eq, spec.ending_question, "如果是你，你会怎么选？评论区聊聊");
        const cta = document.createElement("div");
        cta.className = "deck-pv-card";
        const badge = document.createElement("span");
        badge.className = "deck-pv-tag";
        badge.textContent = spec.cta_badge || "QUORA · 每日双语视野";
        const txt = document.createElement("p");
        txt.className = "deck-pv-zh";
        txt.textContent = spec.cta_text || "关注主页，每天 3 分钟读懂全球高赞问答";
        cta.append(badge, txt);
        deckPreviewEl.append(eq, cta);
      } else {
        deckPreviewEl.dataset.kind = "answer";
        const ans = spec.answers[previewCardIndex - 1] || {};
        const card = document.createElement("div");
        card.className = "deck-pv-card";
        const author = document.createElement("div");
        author.className = "deck-pv-author";
        author.textContent = `${ans.author || "匿名答主"}${ans.upvotes ? ` · ▲ ${ans.upvotes}` : ""}`;
        card.appendChild(author);
        if (ans.image) {
          const img = document.createElement("img");
          img.className = "deck-pv-img";
          img.src = ans.image;
          img.referrerPolicy = "no-referrer";
          img.alt = ans.image_caption || "回答配图";
          card.appendChild(img);
          if (ans.image_caption) {
            const cap = document.createElement("div");
            cap.className = "deck-pv-muted";
            cap.textContent = `▲ ${ans.image_caption}`;
            card.appendChild(cap);
          }
        }
        if (ans.en) {
          const en = document.createElement("p");
          en.className = "deck-pv-en deck-pv-quote";
          renderHighlightedNodes(en, ans.en);
          card.appendChild(en);
        }
        if (ans.zh) {
          const zh = document.createElement("p");
          zh.className = "deck-pv-zh";
          renderHighlightedNodes(zh, ans.zh);
          card.appendChild(zh);
        }
        if (Array.isArray(ans.vocab) && ans.vocab.length) {
          const box = document.createElement("div");
          box.className = "deck-pv-vocab";
          box.textContent = ans.vocab.map(v => (v.meaning ? `${v.phrase} — ${v.meaning}` : v.phrase)).join("\n");
          card.appendChild(box);
        }
        deckPreviewEl.appendChild(card);
      }
    };

    const refreshDeck = () => {
      const spec = readDeckFields();
      byId("deck-upload-row").hidden = spec.music !== "upload";
      deckMusicFile.required = spec.music === "upload";
      if (spec.music !== "upload" && deckMusicPreview) deckMusicPreview.pause();
      renderDeckCardPreview(spec);
    };

    const saveDeckDraft = () => {
      try {
        localStorage.setItem(deckDraftKey, JSON.stringify(readDeckFields()));
        byId("deck-draft-status").textContent = "草稿已保存在当前浏览器";
      } catch {
        byId("deck-draft-status").textContent = "当前浏览器无法保存草稿";
      }
    };

    const clearDeckResult = () => {
      if (deckDownloads.hidden) return;
      deckDownloads.hidden = true;
      deckGallery.textContent = "";
      deckStatus.textContent = "";
      deckStatus.classList.remove("error");
      deckPlayer.pause();
      deckPlayer.removeAttribute("src");
      deckPlayer.load();
      deckObjectUrls.forEach((url) => URL.revokeObjectURL(url));
      deckObjectUrls = [];
      for (const id of ["deck-download-kit", "deck-download-video", "deck-download-notes"]) {
        byId(id).removeAttribute("href");
      }
    };

    const showDeckDraftPreview = () => {
      clearDeckResult();
      deckPlayer.hidden = true;
      deckPreviewEl.hidden = false;
      byId("deck-preview-label").textContent = "3:4 杂志卡片预览";
    };

    try {
      const savedDeck = JSON.parse(localStorage.getItem(deckDraftKey));
      if (savedDeck && typeof savedDeck === "object") {
        fillDeckFields(savedDeck);
      } else {
        fillDeckFields(deckExample);
      }
    } catch {
      fillDeckFields(deckExample);
    }
    refreshDeck();

    bindAudioPreview(deckMusicFile, deckMusicPreview, deckFields.musicStart, byId("deck-music-use-current"), () => {
      refreshDeck();
      saveDeckDraft();
      showDeckDraftPreview();
    });

    byId("deck-prev")?.addEventListener("click", () => {
      previewCardIndex = Math.max(0, previewCardIndex - 1);
      refreshDeck();
    });
    byId("deck-next")?.addEventListener("click", () => {
      previewCardIndex++;
      refreshDeck();
    });
    byId("deck-add-answer")?.addEventListener("click", () => {
      if (deckAnswersState.length >= 10) return;
      deckAnswersState.push({ author: "", meta: "", upvotes: "", en: "", zh: "", vocab: [] });
      renderAnswerEditors();
      previewCardIndex = deckAnswersState.length;
      refreshDeck();
      saveDeckDraft();
      showDeckDraftPreview();
    });
    byId("deck-sample")?.addEventListener("click", () => {
      fillDeckFields(deckExample);
      previewCardIndex = 0;
      refreshDeck();
      saveDeckDraft();
      showDeckDraftPreview();
    });
    deckForm.addEventListener("input", () => {
      refreshDeck();
      saveDeckDraft();
      showDeckDraftPreview();
    });

    deckForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (deckGenerating) return;
      deckGenerating = true;
      const input = { ...readDeckFields(), audioFile: deckMusicFile.files[0] };
      const fieldset = byId("deck-fields");
      fieldset.disabled = true;
      showDeckDraftPreview();
      deckStatus.classList.remove("error");
      deckStatus.textContent = "正在渲染 3:4 双语杂志套图...";
      deckProgress.hidden = false;
      deckProgress.value = 0;
      try {
        const result = await generateThread(input, { onProgress: (percent) => { deckProgress.value = percent; } });
        const slug = safeSlug(stripHighlightMarkers(input.question_zh));
        const prefix = slug ? `${slug}-` : "";

        const kitUrl = URL.createObjectURL(result.kit);
        const notesUrl = URL.createObjectURL(result.notes);
        deckObjectUrls.push(kitUrl, notesUrl);

        const kitLink = byId("deck-download-kit");
        kitLink.href = kitUrl;
        kitLink.download = `${prefix}bilingual-deck-kit.zip`;

        const notesLink = byId("deck-download-notes");
        notesLink.href = notesUrl;
        notesLink.download = `${prefix}publish.md`;

        const videoLink = byId("deck-download-video");
        if (result.video) {
          const videoUrl = URL.createObjectURL(result.video);
          deckObjectUrls.push(videoUrl);
          videoLink.href = videoUrl;
          videoLink.download = `${prefix}final.mp4`;
          videoLink.hidden = false;
          deckPlayer.src = videoUrl;
          deckPlayer.hidden = false;
          deckPreviewEl.hidden = true;
          byId("deck-preview-label").textContent = "9:16 翻页成片预览";
        } else {
          videoLink.hidden = true;
        }

        deckGallery.textContent = "";
        result.cards.forEach((blob, idx) => {
          const cardUrl = URL.createObjectURL(blob);
          deckObjectUrls.push(cardUrl);
          const item = document.createElement("a");
          item.className = "deck-thumb";
          item.href = cardUrl;
          item.download = `${prefix}card-${String(idx + 1).padStart(2, "0")}.png`;
          const img = document.createElement("img");
          img.src = cardUrl;
          img.alt = result.cardLabels[idx] || `卡片 ${idx + 1}`;
          const cap = document.createElement("span");
          cap.textContent = `${String(idx + 1).padStart(2, "0")} · ${result.cardLabels[idx] || "卡片"}`;
          item.append(img, cap);
          deckGallery.appendChild(item);
        });

        deckDownloads.hidden = false;
        deckStatus.textContent = result.video
          ? `已生成 ${result.cards.length} 张 3:4 双语卡片与 ${result.seconds} 秒 9:16 翻页视频。`
          : `已生成 ${result.cards.length} 张 3:4 双语杂志卡片。`;
      } catch (error) {
        deckStatus.classList.add("error");
        deckStatus.textContent = error.message || "生成失败，请检查输入后重试。";
      } finally {
        deckProgress.hidden = true;
        fieldset.disabled = false;
        deckGenerating = false;
      }
    });
  }

  // --- Workspace Mode Tab Switching ---
  const modeTabs = typeof document.querySelectorAll === "function"
    ? document.querySelectorAll("[data-work-mode]")
    : [];
  const deckPanel = byId("deck-panel");
  const scrollPanel = byId("scroll-panel");
  const deckAside = byId("deck-aside");
  const scrollAside = byId("scroll-aside");
  const setWorkMode = (mode) => {
    activeWorkMode = mode === "scroll" ? "scroll" : "deck";
    modeTabs.forEach((btn) => {
      const active = btn.dataset.workMode === activeWorkMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (deckPanel) deckPanel.hidden = activeWorkMode !== "deck";
    if (scrollPanel) scrollPanel.hidden = activeWorkMode !== "scroll";
    if (deckAside) deckAside.hidden = activeWorkMode !== "deck";
    if (scrollAside) scrollAside.hidden = activeWorkMode !== "scroll";
  };
  if (modeTabs.length) {
    modeTabs.forEach((btn) => btn.addEventListener("click", () => setWorkMode(btn.dataset.workMode)));
    setWorkMode("deck");
  }
})();
