# Quora Studio

[打开中文滚动视频工作台](https://pkc-www.github.io/quora-studio/) · [Bot 网页指南](./guide.html) · [Markdown 说明](./AGENT_GUIDE.md) · [llms.txt](./llms.txt) · [输入示例](./examples/input.json)

把中文稿件生成 1080 × 1920、30 fps 的 H.264 MP4（支持 `fastStart` 秒开播放）。封面、正文、发布文案、来源和可核验的互动记录随 ZIP 一起交付。视频和上传的音乐在当前浏览器处理，草稿保存在当前浏览器。

支持选择排版主题（`night` 深色夜读、`paper` 暖纸墨字、`obsidian` 极简纯黑）、正文字号（`small` 小号、`medium` 标准、`large` 大号）与背景质感（`solid` 纯净纯色、`dynamic` 动态呼吸光影）；支持在正文中用 `**文字**` 标出金句胶囊高亮，并在滚动视口提供上下渐隐遮罩与底部阅读进度条。自定义配乐支持上传 MP3／WAV／M4A／AAC／OGG／FLAC 或直接选 MP4／MOV 视频提取音轨，并提供内联音频试听、起始切入秒数（`musicStart`）与音量调节（`musicVolume`），内置与上传音乐均自动应用 1 秒淡入与 2 秒淡出。

自动化助手负责寻找 Quora 回答、记录热度证据和编写中文稿（支持「爆款二创改写」「神回复卡点」「中文摘要编译」「全文翻译」「原创」等多种体裁）。可以在支持 H.264 编码的 Chrome 或 Edge 中操作网页，也可以使用 `tools/generate.cjs`（支持 `--music` 传入本地配乐）调用相同的浏览器接口。在线入口不需要账号或 API Key。

## 运行方式

通过 Pages 网址访问，或在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1` 后打开 `http://127.0.0.1:8080/`。部署源为本仓库 `main` 分支的根目录。

## 随站资源

- [mp4-muxer 5.2.2](https://github.com/Vanilagy/mp4-muxer) 完成 MP4 封装。许可证见 [vendor/MP4-Muxer-LICENSE.txt](./vendor/MP4-Muxer-LICENSE.txt)。
- [JSZip 3.10.1](https://github.com/Stuk/jszip) 打包交付文件。许可证见 [vendor/JSZip-LICENSE.txt](./vendor/JSZip-LICENSE.txt)。
- [Noto Sans CJK SC](https://github.com/notofonts/noto-cjk) 提供中文字体。许可证见 [assets/OFL.txt](./assets/OFL.txt)。
- 内置音乐取自本项目原创合成的器乐循环。
