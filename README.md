<p align="center"><img src="assets/brand/app-icon.svg" width="88" alt="Linepin · 拾线"></p>

# Linepin · 拾线

**用 Claude Code、Codex 和 Antigravity 在本机项目里完成任务、查看进度并验收改动。**

拾线是一款由单个所有者在本机使用的桌面工作台。你可以把任务交给 Claude Code、Codex 或 Antigravity，也可以让多个 AI 角色组成团队协作。每个项目有独立的对话列表，执行过程、待处理事项和交付结果都跟着对话走。

## 从第一条任务开始

1. **选择工作位置。** 可以直接在默认工作目录开始，也可以选择本机文件夹或 Git 仓库。普通文件夹直接使用原目录，Git 仓库中的任务可以用隔离分支执行。
2. **说要做什么，然后发送。** 选好 CLI 就能发送，也可以指定角色或团队。选团队时，由负责人安排分工并汇总结果。
3. **查看进度，处理请求。** 执行过程显示在对话中。遇到需要回答、确认或审批的事项，可以从「需要你处理」直接打开。
4. **核对结果，接着说。** 单个角色的交付由你验收或要求修改，团队的工作在团队内部验收。之后都可以在原对话里继续。改动保留在 Git 分支上，对话完成后可以合并到项目的当前分支。

例如，打开一个 Git 仓库，把「找出导出 CSV 时中文乱码的原因，修复并补一个回归测试」交给 Codex。完成后回到原对话查看改动和交付说明。

## 使用 CLI 原生能力

设置中的 CLI 检查会根据版本显示预期能力。执行中直接发送文字，会送入正在进行的会话，消息下方显示是否送达；没送达时留给下次执行。图片输入取决于会话能力与模型支持。

展开「执行详情」可以查看 CLI 回报的模型、启动和首段回复耗时。运行时可查看 CLI 提供的计划、差异片段和子任务计数。新建可写 Claude 对话时，可在输入框下方的「试用选项」里勾选「Claude 自由回复与宿主工具（试用）」，让 Claude 直接回复并通过宿主工具提交审批、派活和调度请求。

新对话可在「试用选项」里勾选「接收 CLI 原生权限请求（试用）」。在原对话核对操作参数，选择「仅允许本次」或「拒绝本次」。两分钟内未答复会自动拒绝。请留意，CLI 自身规则允许的操作可能不会询问。收到 Claude Code 或 Codex 提问时，可填写或跳过。回答不能授权操作。Codex 普通模式是否发问取决于 CLI 的版本和配置。团队派活、定时任务和业务审批继续沿用原流程。详见[能力范围和验证方法](docs/development/native-capabilities.md)。

## 在原对话切换 CLI

等本轮执行结束，在输入框下方把 Codex 切到 Claude Code，或者在可写角色下切到 Antigravity。展开「核对交接内容」查看将共享的记录，再写下一步要求，点击「交接并继续」。例如让 Codex 修复问题后，交给 Claude Code 核对回归风险。只改选项不会发送消息。

对话、工作目录、分支和已有改动保留。目标服务会收到任务和历史上下文，使用自己的新会话。先前的审批不再适用，需要的附件请重新选择。要独立探索时，仍可另开对话。

## 按你的方式工作

- **成员和团队**支持为不同角色配置职责、权限和技能，保存后即可使用。CLI 和模型在开始对话时选择，也可以给角色设默认值。
- **定时任务**按每天、每周、固定间隔或指定时间自动执行，每一轮接在同一段对话里。完全退出应用期间不执行，也不补跑。
- **技能**页先显示本机已有技能。需要新技能时，可以查看来源、许可和文件，再安装并绑定到角色。
- **后台执行**允许关掉窗口后继续工作。重新打开窗口可回到对话，完全退出应用会停止执行。
- **飞书协作**可以为项目关联一个话题群，每条新对话在群内有自己的话题，同步进度、待处理请求和交付摘要。历史对话按需选择同步。接入步骤和验证状态见[飞书协作说明](docs/product/interaction-redesign.md#飞书项目群与对话话题)。

在 Git 项目的输入框点「@ 引用」可插入跟踪文件路径和同项目对话摘录。已有执行分支时，可按需查询 GitHub PR 和 CI，需 GitHub 的 `origin` 和已登录的 `gh`。失败项可放回草稿。创建 PR 的请求也先进入草稿，由你核对后发送。合并到项目只改变本地仓库。

界面支持简体中文、英语，以及浅色、深色和跟随系统外观。

## 从源码体验

Windows 和 macOS 可从源码运行，正式安装包尚未发布。请准备 Git、Node.js 24.18.0 和 pnpm 12.3.4。执行任务需要本机安装 Claude Code、Codex 或 Antigravity 中的至少一种。你可以使用已登录的 CLI 账户，也可以在拾线中配置自定义模型接口。

```sh
git clone https://github.com/CerrorJ/linepin.git
cd linepin
pnpm install --frozen-lockfile
node node_modules/electron/install.js
pnpm kernel:assemble
pnpm dev
```

启动后，可在「设置 → 执行环境」查看 CLI 版本和登录状态，在「设置 → 模型配置」管理自定义配置。

## 开发与贡献

桌面应用使用 Electron、React 和 TypeScript。执行与调度由 [Agent-Team](https://github.com/CerrorJ/Agent-Team) 提供，构建时会按锁定版本装配内核。

- [开发规范](docs/development/standards.md) · [协作说明](AGENTS.md)
- [架构设计](docs/architecture/README.md) · [内核集成](docs/architecture/kernel-integration.md)
- [现行交互方案](docs/product/interaction-redesign.md) · [历史交互原型](https://github.com/CerrorJ/linepin/tree/99c05cb93a026cbac08b6b5b811c3c673064cdb9)
- [开发进度与验证记录](docs/development/progress.md) · [历史候选验收（2026-10）](docs/development/release-readiness.md)

## 许可证

[MIT](LICENSE)
