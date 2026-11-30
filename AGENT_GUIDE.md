# 用 Quora Studio 生成中文滚动文案视频

收到任务后，先搜索和核对 Quora 回答，再编写中文稿并调用工作台。交付视频、封面、文案和来源记录。选题与翻译由执行任务的助手完成，网站负责渲染和打包。[打开工作台](https://pkc-www.github.io/quora-studio/)

你需要能操作支持 H.264 编码的 Chrome 或 Edge，或能运行下方的 Node.js 脚本。只可读取网页的助手可以完成选题、取证和输入 JSON，再将 JSON 交给可运行浏览器的执行器。成片由浏览器下载到运行机器。

## 筛选回答

1. 先确定方向。职场找具体困境与经验，例如晋升或求职。海外找有地区及年代背景的生活经历。冷知识找可用可靠来源核实、能一句话说清的发现。
2. 用 Quora 站内搜索和公开网页搜索找候选。保留真实的回答永久链接、页面显示的署名、回答主题和可访问状态。打开具体回答核对正文和上下文。遇到登录墙、删除、截断或其他访问限制时，跳过该回答。只有问题页链接而无法定位回答的候选也跳过。
3. 比较同一方向至少三个候选。逐条记录实际看见的互动指标、显示值、取证时间（ISO 8601，含时区）和来源 URL。问题页的累计指标只能归给问题。别把搜索排名、抓取时间、问题的总浏览量或搜索引擎摘要当成回答热度。近似值如 `1.2K` 保留原样。
4. 若要声称近期升温，至少在两个可比较时刻查看同一对象、同一口径的指标。记录间隔和可核实的差值，例如「24 小时内赞同由 38 到 51」。空白指标用缺失状态记录。取不到第二次可比观测时，只能给出当前看到的互动量。没有足够互动证据就标为「候选故事」或换题，标题、视频、封面和发布文案都避免使用「热门」「爆火」「热度上涨」。
5. 给每个候选的受众相关性、故事可读性、可核验性和互动证据各打 0–2 分，附一句评分依据。来源不可核验、使用权限不满足所选方式的候选先淘汰。用回答 URL 和叙事要点与已做清单去重，选分数最高且角度有差异的一条。比较时按相同互动指标和时间窗口解释分数，无法观察的候选其互动证据记 0。

## 编写中文稿

可从以下检索式开始，把英语关键词换成任务指定的方向。打开搜索结果后，以页面上实际可见、可复核的回答为准。

```text
site:quora.com inurl:/answer/ "career mistake"
site:quora.com inurl:/answer/ "culture shock" Japan
site:quora.com inurl:/answer/ "everyday science" explanation
```

在输入 JSON 的 `evidence` 对象中，可以用 `observations` 数组记录每次观测，用 `assessment` 解释选择依据，并用 `reuseBasis` 记录授权或选择摘要方式的依据。每条观测记录 `observedAt`、`answerUrl` 和实际显示的 `upvotesDisplay` 等字段。缺失指标填 `null`。时间使用真实观测时间，精确差值仅用精确计数计算。证据会写入 ZIP 中的 `source.json`，总长度限制为 8 KB。

- 记录准确的回答 URL 与页面显示的作者名。将未经证实的个人经历写成「作者称」或「作者回忆」。冷知识和可能误导读者的数据用可靠来源独立核实。
- 默认考虑「中文摘要编译」。阅读完整回答之后，用自己的语言重述关键事实和观点，保留限定条件，不新增场景、数据、对话或反转。避免大段复刻原文，也不要在素材包收录未经授权的原文全文。
- 选择「全文翻译」时，先取得完整、可访问且允许翻译与再发布的原文，记录授权依据和适用范围。按原作者的观点、顺序和语气译完整篇，保留必要语境，并标注译者说明。来源许可不清时改做合适的摘要或换稿。
- 选择「原创」时按原创标注，给出实际署名，来源 URL 可留空。示例 JSON 是原创，未使用 Quora 来源或热度数据。
- 写短标题和易扫读的自然段。发布前检查署名、可识别的私人信息、引文和事实。把保留的互动观测、候选比较、使用权限和事实核查链接放进 `evidence`，只记录可随素材包分享的内容。

## 在浏览器里操作

1. 打开工作台，填写标题、中文稿、作者、来源和内容类型。选择时长与配乐，再开始生成。
2. 播放 MP4，检查开头和结尾、文字滚动是否完整、中文字幕是否有缺字以及配乐是否符合设置。查看封面裁切、纯文本、发布文案、来源元数据。
3. 下载 ZIP。包内应包含 `final.mp4`、`cover.png`、`copy.txt`、`publish.md`、`source.json`。最终交付 ZIP 和按需单列的视频、封面及文案。说明所用内容类型、回答 URL 和证据状态，不自动投稿。

## 通过 Node.js 自动生成

在执行机器上安装 Node.js 和支持 H.264 编码的桌面 Chrome。首次运行可以用下面的命令取得脚本，并先用原创示例验证下载。已有仓库副本时从安装依赖这一步开始。[示例 JSON](https://pkc-www.github.io/quora-studio/examples/input.json) · [CLI 源文件](https://pkc-www.github.io/quora-studio/tools/generate.cjs)

```powershell
git clone https://github.com/pkc-www/quora-studio.git
cd quora-studio
npm install --no-save --no-package-lock playwright
node tools/generate.cjs examples/input.json output --channel chrome
```

每次运行会在指定输出目录下新建唯一的 `quora-*` 子目录。使用系统 Chrome 可传 `--channel chrome`，自定义 Chrome 可传 `--chrome "C:\Program Files\Google\Chrome\Application\chrome.exe"`。默认网址为部署后的工作台，预览或本地测试可用 `--url http://127.0.0.1:8080/`。使用 `--timeout 600000` 可调整页面加载与生成的超时上限（毫秒）。CLI 只执行生成和下载。生成后仍需按上节检查内容。

页面公开 `window.QuoraStudio.generate(input, { onProgress } = {})`。输入包含 `title`、`text`、`author`、`url`、`kind`（中文摘要编译 / 全文翻译 / 原创）、`duration`（0 自动或 15–180 秒）、`music`（builtin / none），以及可选的对象 `evidence`。返回 Promise，其结果包含 `video`、`cover`、`copy`、`notes`、`kit` 五个 Blob 和时长 `seconds`。
