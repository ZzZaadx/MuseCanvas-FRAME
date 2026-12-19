# 参与 MuseCanvas FRAME

小改动可以直接在 GitHub 打开文件，点击铅笔编辑，按提示 Fork 并创建 Pull Request。大改动建议先开 Issue 讨论。

1. Fork 仓库，从 main 创建分支，聚焦一项改动。
2. 新增 Skill 时在 ui/frame/public/skill-catalog.js 设置唯一 id、名称、分组、summary、focus、sample.subject 和可选 variants。保持旧 id 稳定以兼容已有画布。
3. 在 Windows 运行 build.cmd，使用 Node.js 20+ 运行 node --test tests/logic.test.mjs。界面改动附截图，说明如何复现和验证。没有验证的部分请注明。
4. 向本仓库 main 提交 PR。维护者审核后合并。请勿提交密钥、账号目录、个人项目或无权分享的素材。

参与贡献即表示同意将自己的贡献按本仓库 MIT 许可提供。第三方内容请保留原许可和来源。
