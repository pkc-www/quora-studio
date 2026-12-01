# Quora Studio

[打开工作台](https://pkc-www.github.io/quora-studio/) · [Bot 网页指南](./guide.html) · [Markdown 说明](./AGENT_GUIDE.md) · [llms.txt](./llms.txt) · [V2 示例 JSON](./examples/thread-input.json) · [滚动示例 JSON](./examples/input.json)

纯前端中文内容与双语杂志视频工作台，支持两种创作模式，全程在当前浏览器内本地渲染和打包，无需账号或 API Key：

1. **✦ 双语杂志卡片（V2 主推）**：输入 1 个英文原题与 1–10 条双语回答，导出 **3:4 杂志风格套图（1080 × 1440 PNG）** 与 **9:16 翻页视频（1080 × 1920 H.264 MP4，`fastStart`）**。支持 `quora-editorial`、`ivory-ink`、`noir-gold`、`reddit-flame` 四款排版预设、荧光笔划线 / 胶囊高亮（`**文字**`）、`EXPRESSION NOTE` 地道表达笔记，以及超长回答自动拆分为「EN+表达卡」与「ZH精译卡」。
2. **经典滚动长文**：把中文稿件生成 1080 × 1920、30 fps 的 H.264 MP4，支持 `night` / `paper` / `obsidian` 主题、多档字号、`solid` / `dynamic` 背景质感、`**文字**` 金句胶囊高亮、上下渐隐遮罩与底部阅读进度条。

配乐支持内置轻音乐或上传 MP3／WAV／M4A／AAC／OGG／FLAC 及 MP4／MOV 视频提取音轨，提供内联音频试听、起始切入秒数（`musicStart`）与音量调节（`musicVolume`），并自动应用 1 秒淡入与 2 秒淡出。命令行脚本 `tools/generate.cjs` 会自动识别 `answers` 数组切换双语杂志或经典滚动模式，支持 `--music` 传入本地配乐或视频提取音轨。

## 运行方式

通过 Pages 网址访问，或在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1` 后打开 `http://127.0.0.1:8080/`。部署源为本仓库 `main` 分支的根目录。

## 随站资源

- [mp4-muxer 5.2.2](https://github.com/Vanilagy/mp4-muxer) 完成 MP4 封装。许可证见 [vendor/MP4-Muxer-LICENSE.txt](./vendor/MP4-Muxer-LICENSE.txt)。
- [JSZip 3.10.1](https://github.com/Stuk/jszip) 打包交付文件。许可证见 [vendor/JSZip-LICENSE.txt](./vendor/JSZip-LICENSE.txt)。
- [Noto Sans CJK SC](https://github.com/notofonts/noto-cjk) 提供中文字体。许可证见 [assets/OFL.txt](./assets/OFL.txt)。
- 内置音乐取自本项目原创合成的器乐循环。
