# 用 Quora Studio 生成中文双语杂志卡片与滚动视频

收到任务后，先搜索和核对 Quora / Reddit 回答，再编排内容并调用工作台（在线 Pages 版或本地 `http://127.0.0.1:8765` POST 接口）。[打开工作台](https://pkc-www.github.io/quora-studio/) · [浏览器网页版指南](./guide.html) · [V2 示例 JSON](./examples/thread-input.json)

V2 工作台默认主推 **「✦ 双语杂志卡片（小红书/抖音主推）」**（一问多答 3:4 杂志套图 + 9:16 翻页视频），并完整保留 **「经典滚动长文」**（9:16 竖屏滚动视频）。

## 筛选回答

1. **优先覆盖 7 类高张力方向**：`爽文反击`（规则反击）、`行业内幕`（信息差揭秘）、`离奇经历`（强反转亲历）、`神回复`（一针见血回怼）、`职场成长`（真实困境与代价）、`海外见闻`（文化冲突）、`冷知识`（反常识可核实发现）。
2. **严格核验来源与数字**：保留真实的回答永久链接、页面显示的作者名和真实互动指标。严禁编造虚假点赞数、评论数、对话或反转。无法获取赞同/评论数时留空（渲染器会自动展示 `VERIFIED THREAD · 双语精读`）。
3. **多答选优（V2 杂志模式推荐 1 个痛点问题 + 3–6 条递进神回复）**：
   - 第 1 条回答放全篇最犀利简短的 2 句钩子（3 秒抓眼球）；
   - 中间回答放认知反差、行业内幕或扎实方法论，并提炼 1–3 个 `vocab` 地道表达（提升收藏率）；
   - 最后一条回答放有画面感或情感共鸣的真实故事（较长回答会自动拆分为「EN+地道表达卡」与「ZH精译卡」）；
   - 尾卡用 `ending_question` 抛二选一争议提问，搭配 `cta_badge` / `cta_text` 引导关注与收藏。

## `**荧光高亮**` 写法规范

`render.py`、`pages/renderer.js` 与 3:4 杂志卡片会自动剥离正文中的 `**` 标记：
- 在浅色纸面内页（`quora-editorial` / `ivory-ink` / `reddit-flame`）绘制下半部荧光笔划线高亮；
- 在深色背景（封面 / 尾卡 / `noir-gold` / 经典长文）绘制圆角半透明胶囊高亮 + 高对比文字。

### 规则与 4 条禁忌

- **V2 双语杂志卡片**：每条回答的英文 `en` 用 `**...**` 标出 1–2 处核心地道表达（2–8 个英文词）；中文 `zh` 用 `**...**` 标出 1–2 处核心反转或金句（严格 **8–22 个汉字**）。
- **经典滚动长文**：全篇标注 **2–4 处**（每处严格 **8–22 个汉字**）：① 首段黄金 3 秒钩子、② 中段情绪骤变/反转刀刃、③ 尾声高余韵金句。
- **4 条硬性禁忌**：
  1. 严禁把整段全部用 `**...**` 包裹；
  2. 严禁零碎标 2–4 字的普通名词/虚词或纯背景铺垫；
  3. 严禁跨换行（`**不能\n换行**`）、嵌套或遗漏闭合 `**`；
  4. 严禁编造原文不存在的事实、数字或说教式结尾（「这提醒我们/我们要学会」）。

## V2 JSON 输入（`thread-input.json`）

```json
{
  "preset": "quora-editorial",
  "platform": "Quora",
  "community": "Quora 高赞精选",
  "issue_tag": "职场真话 · 双语精读",
  "question_zh": "职场与人生里，**最让人醍醐灌顶的真话**是什么？",
  "question_en": "What is the hardest truth about work and life that took you years to accept?",
  "question_author": "Quora 精选热议",
  "upvotes": "24.6K",
  "comments": "860",
  "answers": [
    {
      "author": "Rohan Kamath",
      "meta": "资深工程师 · 19.7K 赞同",
      "upvotes": "19.7K",
      "en": "Nobody is going to **speak up for you** if you stay silent while drowning.",
      "zh": "如果你在快撑不住时还选择沉默，**没有任何人会替你开口**。",
      "vocab": [{ "phrase": "speak up for oneself", "meaning": "为自己发声、主动争取" }]
    }
  ],
  "ending_question": "这三条真实教训里，**哪一条最戳中你现在的处境**？",
  "cta_badge": "QUORA · 每日双语视野",
  "cta_text": "关注主页，每天 3 分钟读懂全球高赞问答 · 收藏复习地道英语表达",
  "music": "builtin",
  "musicStart": 0,
  "musicVolume": 0.65,
  "exportVideo": true
}
```

## 通过 Node.js 自动生成（`tools/generate.cjs`）

```powershell
npm install --no-save --no-package-lock playwright
node tools/generate.cjs examples/thread-input.json output --channel chrome
node tools/generate.cjs examples/input.json output --music path/to/bgm.mp4 --channel chrome
```

`generate.cjs` 会自动检测输入 JSON 中是否包含 `answers` 数组：有则调用 `window.QuoraStudio.generateThread(input)` 并下载全部 `card-01.png..card-0N.png`、可选 `final.mp4`、`publish.md` 与 `quora-studio.zip`；否则调用 `window.QuoraStudio.generate(input)`。`--music` 支持 `.mp3`、`.wav`、`.m4a`、`.aac`、`.ogg`、`.flac`、`.mp4`、`.mov`。

页面同时公开 `window.QuoraStudio.THREAD_GUIDE` 与 `window.QuoraStudio.GUIDE` 供自动化 Bot 直接读取。

## 本地工作台（`http://127.0.0.1:8765`）HTTP POST 接口

所有写接口需携带 `X-Local-Token`（从 `GET /session.js` 获取）：
- `POST /api/deck-demo`：创建/返回双语杂志演示草稿；
- `POST /api/simple`：创建含 `deck` 对象或经典 `scroll_text` 的草稿；
- `POST /api/jobs/<id>/deck-ai`：调用文本服务将长文提炼为 `deck`；
- `POST /api/jobs/<id>/deck-cards`：导出 3:4 双语杂志套图（`{"expected_revision": ...}`）；
- `POST /api/jobs/<id>/deck-video`：导出 9:16 翻页视频（`{"expected_revision": ..., "resolution": "1080"}`）；
- `POST /api/jobs/<id>/music`：上传音频或 `.mp4`/`.mov` 原始字节流提取音轨；
- `POST /api/jobs/<id>/render` / `/cards`：经典长文视频与 3:4 故事卡片导出。
