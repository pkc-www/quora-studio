# Quora Studio

[打开中文滚动视频工作台](https://pkc-www.github.io/quora-studio/) · [给 AI 助手的操作说明](./AGENT_GUIDE.md) · [输入示例](./examples/input.json)

把中文稿件生成 1080 × 1920、30 fps 的 H.264 MP4。封面、正文、发布文案、来源和可核验的互动记录随 ZIP 一起交付。视频和上传的音乐在当前浏览器处理，草稿保存在当前浏览器。

自动化助手负责寻找 Quora 回答、记录热度证据和编写中文稿。可以在支持 H.264 编码的 Chrome 或 Edge 中操作网页，也可以使用 `tools/generate.cjs` 调用相同的浏览器接口。在线入口不需要账号或 API Key。

## 运行方式

通过 Pages 网址访问，或在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1` 后打开 `http://127.0.0.1:8080/`。部署源为本仓库 `main` 分支的根目录。

## 随站资源

- [mp4-muxer 5.2.2](https://github.com/Vanilagy/mp4-muxer) 完成 MP4 封装。许可证见 [vendor/MP4-Muxer-LICENSE.txt](./vendor/MP4-Muxer-LICENSE.txt)。
- [JSZip 3.10.1](https://github.com/Stuk/jszip) 打包交付文件。许可证见 [vendor/JSZip-LICENSE.txt](./vendor/JSZip-LICENSE.txt)。
- [Noto Sans CJK SC](https://github.com/notofonts/noto-cjk) 提供中文字体。许可证见 [assets/OFL.txt](./assets/OFL.txt)。
- 内置音乐取自本项目原创合成的器乐循环。
