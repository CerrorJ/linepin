<p align="center"><img src="assets/brand/app-icon.svg" width="88" alt="Linepin · 拾线"></p>

# Linepin · 拾线

拾线让你在本机项目中使用 Claude Code、Codex 和自定义角色完成任务。可在同一输入框选择个人或团队，查看执行过程，处理审批并核对交付。飞书是可选的协作渠道。

## 从项目到交付

1. 新建项目并选择文件夹。发送前确认项目、执行者和权限。普通文件夹会在原处执行，Git 仓库使用隔离分支。
2. 选择个人后发送，或选择团队预览并修改分工。当前窗口分别保留各项目未发送的草稿。
3. 在“需要你处理”中核对具体的审批或交付。验收通过只记录决定，不会自动合并分支。要求修改并重新执行会退回当前交付。
4. 待验收时可单独追问，已验收后可基于结果继续。两者都在同一项目新建对话，只携带你确认的参考文字。

“技能”默认显示本机发现和拾线已安装的版本。需要新能力时再点“添加技能”，核对来源、许可与文件，确认安装后到角色中绑定。发现、安装和绑定是三个不同的状态。

## 可选的飞书协作

本地项目和团队可直接工作。需要协作时，先在「成员」为一个角色授权飞书机器人，再从侧栏项目菜单打开「项目设置 → 飞书协作」。可以新建私有话题群，也可以先邀请机器人进入已有话题群，填写群 ID 并验证。群成员可以查看对话标题、进度、人工请求和交付摘要。

**关联后只自动同步新对话**。每条对话建立一个独立话题，团队子步骤和重试留在其中。旧对话可以在项目设置批量勾选，或在单条对话内点「同步到飞书」。普通群聊文字不会触发执行。详见[同步内容、权限与解除关联](docs/product/interaction-redesign.md#飞书项目群与对话话题)。

## 当前阶段

架构基线为 v0.2，已按 2026-10-22 用户指令进入正式开发。桌面主线已接入 Electron/React、真实 Agent-Team 内核、项目任务与交付验收、对象版本和双 CLI 团队闭环。M3人工处理与飞书本机连接经独立验证，真实租户待专用凭据；M4技能、备份恢复、诊断及Windows验证安装器的真实闭环已验证，整体尚未封板。原型首增量`6d3d288`的[Windows/macOS CI](https://github.com/CerrorJ/linepin/actions/runs/40077244639)全绿，含真实开发/打包Electron运行及本机安装包装配；macOS用户设备、真实CLI、实际安装升级等仍待验收。阶段进度、关联提交、证据和限制见 [开发交接](docs/development/progress.md)。

**Agent-Team 是唯一内核；Linepin 消费固定提交与摘要的产物。项目、角色、Run、调度、Git、CLI 和验收均在内核维护，桌面只消费协议。界面支持中英文、浅色/深色/跟随系统，并保存本机偏好。**

在界面“设置 / Settings”中切换“语言 / Language”和“外观 / Appearance”，立即生效并在重启后保留。当前本地候选、验证范围及后续入口见[发行交接](docs/development/release-readiness.md)。

界面按[现行交互方案](docs/product/interaction-redesign.md)验收。历史[原型快照](https://github.com/CerrorJ/linepin/tree/99c05cb93a026cbac08b6b5b811c3c673064cdb9)保留审批和验收语义。下文按时间记录早期增量，旧页面布局仅供追溯。

角色复制`4fdd9fe`[CI](https://github.com/CerrorJ/linepin/actions/runs/40171628155)双平台通过，各36单元/6装配、开发及实际包34通过16跳过，未签名NSIS与ARM64 DMG/ZIP装配通过；固定090内核和[角色复制](docs/development/role-copy.md)已完成Windows独立验收/审查。[草稿入口](docs/development/role-draft-entry.md)后续已提交c303；用户设备、正式旧密文升级和签名等仍见[外部清单](docs/development/pending-external-validation.md)，Keychain历史及隔离试验失败保留在[调查](docs/development/macos-keychain-investigation.md)。

后续测试维护`26f2f309`的[CI](https://github.com/CerrorJ/linepin/actions/runs/40174133079)双平台成功：各43单元/6装配，开发与实际包36通过16跳过，未签名原生安装包装配通过；c303退出响应失败与历史Keychain/旧停止根因分别保留。随后固定内核0.9.1接入已通过Windows独立Tester/Reviewer、实际包36通过16跳过、真实Codex文件闭环和独立Claude试运行；内核153项及桌面43单元/7装配通过，见[接入记录](docs/development/cli-input-lifecycle.md)。

`feat/project-overview/de97647`已推送并接入[项目卡片与真实仓库详情](docs/development/project-overview.md)。后续8076500固定内核0.9.4/51f0b18，其CI两平台路径回归通过、macOS实际包38通过16跳过，Windows实际包退出异常仍见[调查](docs/development/windows-exit-investigation.md)。`feat/project-task-navigation`进一步接回原型[项目任务筛选跳转](docs/development/project-task-navigation.md)，独立Tester/Reviewer通过；测试退出层35d411d另经真实CLI停止/完全退出验证。最终Windows实际包39通过16跳过、44单元/8装配通过，新CI待核验，M0—M4与整体原型尚未封板。

## 主线与原型

后续[角色卡片与运行设置](docs/development/role-cards.md)已完成Windows限定范围的独立验收：编辑、试运行历史、固定版本启停及草稿往返；角色飞书路由和整体设计差异仍按原型继续推进。

`main` 维护正式桌面源码、架构和开发规范。[产品方案与独立交互原型](https://github.com/CerrorJ/linepin/tree/99c05cb93a026cbac08b6b5b811c3c673064cdb9)可按主线历史中的固定提交查看。

## 架构与开发交接

1. [架构设计 v0.2](docs/architecture/README.md)：技术选型、进程、模块和核心流程。
2. [内核打包与两仓协作](docs/architecture/kernel-integration.md)：唯一源码、进程宿主、版本锁定与升级。
3. [数据与协议](docs/architecture/data-and-protocol.md)：对象、状态机、持久化、幂等和恢复。
4. [迁移与交付计划](docs/architecture/migration-and-delivery.md)：现有能力迁移、阶段验收和跨设备交接。
5. [开发规范 v0.2](docs/development/standards.md)：目录、依赖、编码、测试、提交与发布。
6. [评审确认表](docs/architecture/review.md)：已确认需求、建议决策和待验证问题。
7. [中文 AGENTS.md](AGENTS.md)：另一台设备的 Codex 必须先读的执行约束。

## 在另一台设备开始

```sh
git clone https://github.com/CerrorJ/linepin.git
cd linepin
```

先阅读已确认决策与两仓边界。开发环境使用 Node 24.18.0、pnpm 12.3.4。应直接安装官方`pnpm@12.3.4`；旧pnpm 11启动器自动切到12时仍可能改写工具链锁。不要仅以仓库内`pnpm --version`判断启动器版本。CI相关说明见[原生pnpm修复记录](docs/development/ci-native-pnpm.md)。

```sh
pnpm install --frozen-lockfile
node node_modules/electron/install.js
pnpm kernel:assemble
pnpm dev
```

打包应用使用 `Linepin`（`io.linepin.desktop`），开发态使用 `Linepin-development`，隔离验证安装器使用 `LinepinValidation`。三者分别保存数据，不读取或自动迁移旧版数据。测试目录由 `WEFTPILOT_TEST_DATA` 指定。macOS本机应用目录包补齐无证书的开发ad-hoc签名，正式安装器/公证仍另行验证；详见[开发包与系统凭据边界](docs/development/macos-development-packaging.md)。

`pnpm kernel:assemble` 在隔离缓存中检出锁定内核、冻结安装、构建并校验 tarball 摘要，无需相邻源码目录。`pnpm package` 构建当前系统的全新应用目录；`pnpm package:installer`从干净提交装配本机未签名安装器，`pnpm release:verify <输出目录>`校验实际摘要。签名、公证和公开发布未授权。完整检查和打包验收命令见开发交接与[安装器记录](docs/development/m4-installers.md)。

[Agent-Team](https://github.com/CerrorJ/Agent-Team) 已公开。本机、Desktop CI 和 macOS 通知探针均通过 HTTPS 匿名读取，无需配置跨仓令牌。装配前校验固定仓库地址、完整提交和摘要格式，构建后比对产物 SHA-256。读取失败时检查网络和锁定提交，禁止改用浮动分支。

在 Linepin 仓库中，可用独立工作树查看固定的原型快照。

```sh
git worktree add --detach ../linepin-design 99c05cb93a026cbac08b6b5b811c3c673064cdb9
cd ../linepin-design
npm run dev
```

原型中的运行、授权、Git 和技能安装均为模拟。原型的浏览器存储和执行记录不作为正式数据库或迁移来源。

[Agent-Team](https://github.com/CerrorJ/Agent-Team) 作为内核源码仓库持续维护，拾线消费其锁定版本的打包产物，不复制内核业务源码。开发设备应同时取得两仓；需要时允许同步修改 Agent-Team，并记录内核提交、协议与产物版本。

## 公开范围

仓库已按要求公开。凭据、会话、运行数据和本机配置不入库。本项目采用 [MIT License](LICENSE) 开源许可。
