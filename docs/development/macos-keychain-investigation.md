# macOS CI凭据可用性调查

2026-10-24，角色卡片`2cb75c1`的[实际包失败](https://github.com/CerrorJ/linepin/actions/runs/40099809043/job/120889450160)保留。35单元/6装配、开发应用和DMG/ZIP装配成功，实际包备份首个模型合成密钥保存返回`CREDENTIAL_STORAGE_UNAVAILABLE`；其余实际包用例28通过、14跳过。此前`18465bd`同类双平台检查曾通过，不能据此关闭偶发问题。

本仓`ModelVault.assertAvailable`在`safeStorage.isEncryptionAvailable()`为false时产生该错误，尚未进入本次密文文件发布。现有日志不足以证明为什么系统不可用；不将其直接归因于080内核、角色卡片、SQLite或唯一的系统竞争。

已核对固定[Electron42.0.0 safeStorage源码](https://github.com/electron/electron/blob/v42.0.0/shell/browser/api/electron_api_safe_storage.cc)：同步可用性在app ready后交给OSCrypt。固定[Electron42启动源码](https://github.com/electron/electron/blob/v42.0.0/shell/browser/electron_browser_main_parts.cc)在macOS用应用名称构成Keychain服务与账户名，未加入userData目录。因此单独userData并不隔离相同应用名称的系统条目。此前将实际包测试串行化没有消除失败，这一事实仍保留。

[Electron官方说明](https://www.electronjs.org/docs/latest/api/safe-storage)确认macOS Keychain访问可能需要交互。签名或不同构建的系统识别是否参与本次失败，仍是待原生证据验证的推测，不将它归为本次唯一根因或固定42接口已经证明的行为。正式签名凭据、Mac用户设备权限提示及升级仍未获得本机验证；没有使用签名凭据、修改用户Keychain、关闭系统加密、切换同步/异步接口或把失败降为跳过。

已在独立分支提交推送测试身份隔离`b2d13e2cc68c1ec19b02f337a8d069ab3d778302`：仅darwin且显式测试目录下，以程序路径字符串和测试目录字符串派生稳定测试名；未变更正式名称、Windows身份或加密API。源码/Windows限定范围独立Tester及Reviewer通过，macOS CI尚待核对。该分支仍锁070，不自动合并进080客户端工作区；同路径替换二进制并不会改变派生名，不能称所有签名变化都隔离。即使CI通过，也不等于正式应用已有Keychain条目的升级或根因关闭。

独立Tester已核对隔离分支[CI 40101800458](https://github.com/CerrorJ/linepin/actions/runs/40101800458)：Windows成功（开发/实际包各29通过14跳过）；macOS开发同样通过，但实际包26通过3失败14跳过。备份和诊断的模型合成密钥保存分别返回`CREDENTIAL_STORAGE_UNAVAILABLE`，另一个catalog选项等待超时；第三项没有日志证明同属加密根因。36单元/6装配与NSIS/DMG/ZIP装配均成功，不等于原生安装验收。**测试身份隔离没有解决Mac目标失败**；不将其合入080客户端或写成根因修复，不重跑直到绿色，原分支与原始失败均保留。

后续需要进一步取得原生系统可用性证据；不能从公开日志输出系统密钥、账户、完整环境或Keychain内容。调查暂不阻塞无凭据依赖的CLI检查与界面开发。

随后未包含该隔离代码的080客户端`fa30eb8`[CI 40102151584](https://github.com/CerrorJ/linepin/actions/runs/40102151584)双平台成功，各实际包31通过15跳过。本次未复现与隔离分支仍失败并存，不证明隔离有效，也不证明根因永久消失；不把一次全绿当系统修复。

## 2026-12-21 首次使用系统加密时的初始化顺序

[功能分支](https://github.com/CerrorJ/linepin/actions/runs/50501448572/job/155825498253)和[合并后的 main](https://github.com/CerrorJ/linepin/actions/runs/50587635349/job/156094324786)都在打包应用备份测试的首次模型保存处失败。两份现场记录均为 Linepin，应用已就绪，同步加密不可用。相同文件树的[一次复验](https://github.com/CerrorJ/linepin/actions/runs/50585990269)曾通过。现场没有原生 OSStatus，不能由此确定钥匙串拒绝的具体原因。

[Electron 42](https://github.com/electron/electron/blob/v42.0.0/shell/browser/api/electron_api_safe_storage.cc#L51-L94)首次加载 safeStorage 会安排异步初始化。[Chromium 的 macOS 同步实现](https://github.com/chromium/chromium/blob/148.0.7778.96/components/os_crypt/sync/os_crypt_mac.mm#L111-L134)会在本进程保留首次访问失败。两个后端首次访问的顺序值得单独控制，原位轮询同步接口不能恢复已缓存的失败。

本次让诊断、模型和飞书凭据共用一个按需初始化过程。在 macOS 上只查询异步后端就绪状态，确认就绪后再核验同步接口。初始化超过 8 秒、本次初始化失败或同步接口不可用时，拒绝本次操作。真实凭据继续用原同步格式，加密失败不写文件。Windows 继续使用原系统接口。打包应用备份测试会检查真实应用身份及未启用模拟钥匙串，诊断仅增加打包状态、模拟开关和异步就绪状态。开发态 Playwright 启动器可能加入 Chromium 测试开关，开发态通过不能代替打包应用检查。

[首次修复复验](https://github.com/CerrorJ/linepin/actions/runs/50807441798)中 Windows 已通过，macOS 开发态通过，打包态备份等多项异常且作业超时，未取得完整异常。不能认定初始化顺序已解决原问题。后续仅在 GitHub 托管 macOS 的打包测试期间使用新建、已解锁的独立系统钥匙串，退出时恢复默认值及搜索列表，删除临时钥匙串。没有预置应用条目、修改访问控制、读取原有密钥或使用签名凭据。打包测试在恢复备份并重启后还需通过相同命令键核对原密文。TAP 逐项记录测试结果，失败时立即输出有限的可用性字段。参考 [GitHub 托管机临时钥匙串示例](https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications)。

[第二次复验](https://github.com/CerrorJ/linepin/actions/runs/50814323871/job/156820240282)在首次保存模型时出现应用关闭，诊断用例的进程日志记录 V8 在没有 HandleScope 时创建句柄，并以 SIGSEGV 退出。早期修复在异步后端尚未就绪时提交常量加密，可能进入 [Electron 42 处理排队请求并创建 Buffer 的路径](https://github.com/electron/electron/blob/v42.0.0/shell/browser/api/electron_api_safe_storage.cc#L94-L110)。已移除常量加密，仅在有请求时每 50 毫秒读取一次异步就绪状态。并发请求共用这次等待，失败或超时不会继续轮询或写入凭据。此崩溃和 main 原始的同步接口不可用分别跟踪。
