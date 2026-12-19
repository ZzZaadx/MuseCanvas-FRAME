# MuseCanvas FRAME

Windows x64 创作画布。把参考图连到提示词节点，从左侧选择 19 个视觉专长之一，生成中文或英文草稿，编辑后再采用。

[下载 Windows 版](https://github.com/ZzZaadx/MuseCanvas-FRAME/releases/latest) · [使用说明](使用说明.md) · [参与开发](CONTRIBUTING.md) · [反馈问题](https://github.com/ZzZaadx/MuseCanvas-FRAME/issues)

![FRAME 独立栏与画布](sidebar.png)

## 开始使用

1. 安装 .NET Framework 4.8 和 Edge WebView2 Runtime。关闭旧版，备份 %LOCALAPPDATA%\MuseCanvas\Studio，完整解压发行包并运行 MuseCanvas.exe。
2. 双击画布创建提示词，或直接在左栏搜索 Skill。选中节点后采用会写回该节点，否则会新建节点。
3. 在右上角设置 OpenAI 兼容的 Chat Completions 地址、模型和密钥。生成请求会把文字及勾选的参考图发送给所选服务商，可能计费。采用本身不会发送至 Muse。需要先核对网页草稿时，请关闭「一键提交」。
4. 视频复刻另需 Node.js 20+、FFmpeg 与 FFprobe。画布数据保存在本机，程序不附带模型或服务账号。

## 从源码构建

在 Windows x64 上克隆仓库，运行 `build.cmd`，然后启动根目录的 `MuseCanvas.exe`。仓库附带 WebView2 SDK 1.0.2903.40 所需的 DLL。用 Node.js 20+ 执行 `node --test tests/logic.test.mjs` 检查画布逻辑。

## 开发入口

- [专长目录](ui/frame/public/skill-catalog.js) 定义名称、分组、示例、变体和创作重点。
- [社区版提示词规则](ui/frame/prompt-engine.js) 只为选中的专长构造消息，与个人版输出可能不同。
- [画布](ui/studio.js) 和 [生成面板](ui/frame/panel.js) 负责交互，[桌面桥接](src/Window.cs) 和 [模型调用](src/Services.cs) 负责本机操作。

欢迎 Fork 和提交 PR。项目代码采用 [MIT](LICENSE)，保留 [原画布、Lucide 和 WebView2 声明](licenses/)。独立社区项目，与 Muse 服务方无隶属关系。
