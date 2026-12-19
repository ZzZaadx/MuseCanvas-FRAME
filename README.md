# MuseCanvas FRAME v1.0

**简体中文** · [English](README.en.md)

右上角点击 **EN / 中文** 即时切换界面，选择会保存在本机。旁边的 **GitHub** 按钮会用默认浏览器打开项目。界面语言与提示词输出语言可分开选择。已有草稿、素材编号、部分高级视频模板与外部网页保留原语言。

[**下载 Windows x64 版 · v1.0**](https://github.com/ZzZaadx/MuseCanvas-FRAME/releases/download/v1.0/MuseCanvas-FRAME-v1.0-win-x64.zip)　·　[使用说明](https://github.com/ZzZaadx/MuseCanvas-FRAME/blob/main/使用说明.md)　·　[反馈问题](https://github.com/ZzZaadx/MuseCanvas-FRAME/issues)　·　[参与开发](https://github.com/ZzZaadx/MuseCanvas-FRAME/blob/main/CONTRIBUTING.md)

把参考图、镜头描述和生成结果放在一张无限画布上。想用同一张海岸照片试拍电影分镜、做海报，或改成视频提示词？把照片连到不同的提示词节点，就能并排保留每个版本。

![MuseCanvas 实机画面，左侧是 FRAME 专长栏，中央是海岸参考图与镜头提示词](docs/screenshots/canvas.png)

## 从一张海岸照片开始

### 01　让每份素材都有名字

把图片、视频或音频拖到画布，从素材右侧的圆点连到提示词节点。输入 `@` 就能看见已接线的缩略图。比如你可以用一张图锁定红衣女孩的服装，再用一段视频指定镜头运动。

> 沿用 @图片1 的海岸构图和红色外套。镜头从人物背后缓慢推进，第 5 秒，远处的灯塔在雾中亮起。保留海浪声。

![点击 @ 后，候选框显示图片编号、缩略图和素材名称](docs/screenshots/references.png)

### 02　同一段创意，换一种拍法

在左侧搜索 **电影静帧与分镜**，选择「三联分镜」「21:9」「English」。你可以用中文描述画面，让模型写英文提示词。想看动作如何衔接，切到「视频提示词」即可。

右侧预览可以继续编辑。点击「采用」才会写回选中节点，未选中提示词节点时会新建一个。采用可撤销，也不会自动提交给 Muse。

![FRAME 面板，已选择三联分镜、21:9 宽银幕和英文输出，右侧是待生成的预览区](docs/screenshots/skills.png)

### 03　把喜欢的镜头拆开研究

打开「视频复刻」，导入 MP4、MOV、M4V 或 WebM。程序先在本机检测切点、提取关键帧，再由你选择用 Muse 网页或自己的视觉模型反推提示词。你可以按段核对动作、节奏和运镜，分别保留 A/B 方案与英文首帧描述。

![视频复刻的原片导入界面，展示本机分析流程和反推渠道](docs/screenshots/reverse.png)

## 19 个 Skill 怎么选

| 你想做什么 | 左栏可选专长 |
| --- | --- |
| 为同一角色建立可复用的设定 | 幻想角色设计、选角与人物资产 |
| 拍一张有情绪的人像 | 生命感人像、氛围感人像 |
| 探索镜头、相机质感和取景 | 摄影方法论、全球场景摄影、车窗视角风景 |
| 规划一组连续镜头 | 电影静帧与分镜（单张、三联、九格、视频提示词） |
| 把照片变成插画 | 照片转白纸手绘、街拍照片转插画 |
| 做一张带准确文案的海报 | 中文电影、中式美学、东方文化编辑、地域文化大字、极简杂志编辑、文化碎片拼贴 |
| 制作社交媒体配图 | 趣味社媒与拼贴海报 |
| 设计品牌或整理提案 | 极简 Logo 与品牌标识、概念方案 PPT |

这些专长生成可编辑的提示词。概念方案 PPT 输出逐页指令，需交给演示工具制作文件。

## 第一次使用

1. **启动**　Windows x64 需要 .NET Framework 4.8 和 Edge WebView2 Runtime。下载上方 ZIP，完整解压并运行 `MuseCanvas-FRAME-v1.0.exe`。升级前关闭旧版并备份 `%LOCALAPPDATA%\MuseCanvas\Studio`。
2. **试用画布**　打开自带的「雾岸 · 镜头练习」。双击空白处新建提示词，按 `F` 查看全部节点，`Ctrl + Z` 撤销。画布和素材保存在本机。
3. **启用 FRAME**　在右上角设置中填写兼容 OpenAI Chat Completions 的接口地址、模型名称和密钥。点击生成会把文字和勾选的图片发送给所选服务商，图片输入需要视觉模型。服务商可能计费。
4. **交给 Muse**　右上角打开「Muse 网页」并登录。想先检查草稿，请关闭「一键提交」。填入网页仍会上传接线附件，开启一键提交则会尝试发送。每次最多 8 份附件，合计 16 MB。
5. **可选的视频复刻**　安装 Node.js 20+、FFmpeg 和 FFprobe 后按 `R` 打开。可先预览采样帧，再决定是否交给模型反推。

## 从源码构建

在 Windows x64 上克隆仓库，运行 `build.cmd`，然后启动根目录的 `MuseCanvas-FRAME-v1.0.exe`。仓库附带 WebView2 SDK 1.0.2903.40 所需的 DLL。用 Node.js 20+ 执行 `node --test tests/logic.test.mjs` 检查画布逻辑。

## 开发入口

- [专长目录](ui/frame/public/skill-catalog.js) 定义名称、分组、示例、变体和创作重点。
- [社区版提示词规则](ui/frame/prompt-engine.js) 只为选中的专长构造消息，与个人版输出可能不同。
- [画布](ui/studio.js) 和 [生成面板](ui/frame/panel.js) 负责交互，[桌面桥接](src/Window.cs) 和 [模型调用](src/Services.cs) 负责本机操作。

欢迎 Fork 和提交 PR。项目代码采用 [MIT](LICENSE)，保留 [原画布、Lucide 和 WebView2 声明](licenses/)。独立社区项目，与 Muse 服务方无隶属关系。
