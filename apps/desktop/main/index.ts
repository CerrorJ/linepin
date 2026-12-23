import { app, BrowserWindow, Tray, nativeImage, ipcMain, dialog, safeStorage } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { KernelHost } from './kernel-host'
import { KernelController } from './kernel-controller'
import { systemEncryption } from './credentials'
import { ModelVault } from './model-vault'
import { FeishuVault } from './feishu-vault'
import { registerWorkflowBridge } from './workflow-bridge'
import { registerAppearance, setNativeMenus } from './appearance'
import { titleBarOptions } from './title-bar'
import { DiagnosticReports } from './diagnostic-reports'
import { DesktopNotifications } from './desktop-notifications'

let window: BrowserWindow | undefined
let host: KernelController | undefined
let tray: Tray | undefined
let quitting = false
let quitPending = false
let language: 'zh-CN' | 'en' = 'zh-CN'
// 延迟获取系统加密模块，未使用凭据的工作区无需等待钥匙串。
const encryption = systemEncryption(() => safeStorage, process.platform)
let modelVault: ModelVault | undefined
let feishuVault: FeishuVault | undefined
const root = __dirname
const rendererUrl = pathToFileURL(join(root, 'renderer/index.html')).href
// userData隔离不等于系统Keychain隔离；开发态不复用已打包应用的系统凭据名称。
if (!app.isPackaged) app.setName('Linepin-development')
const userDataOverride =
  process.env.WEFTPILOT_TEST_DATA ||
  (!app.isPackaged ? join(app.getPath('appData'), 'Linepin-development') : undefined)
if (userDataOverride) app.setPath('userData', userDataOverride)
const ownsInstance = app.requestSingleInstanceLock()
if (!ownsInstance) app.quit()

// 安装包和开发版共用同一套图标，避免任务栏显示 Electron 默认图标。
const brandIcon = (name: string): string => join(root, 'renderer/brand', name)

const createWindow = (): void => {
  window = new BrowserWindow({
    width: 1140,
    height: 780,
    minWidth: 700,
    minHeight: 540,
    title: 'Linepin · 拾线',
    icon: brandIcon(process.platform === 'win32' ? 'app-icon.ico' : 'app-icon.png'),
    autoHideMenuBar: true,
    ...titleBarOptions(),
    webPreferences: {
      preload: join(root, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // 关窗只是隐藏，自动试运行等流程仍由页面推进。默认的后台节流会拖慢页面；
      // 界面刚更新就隐藏时，页面还可能完全停住，直到窗口再次显示。
      backgroundThrottling: false,
    },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => {
    if (event.url !== rendererUrl) event.preventDefault()
  })
  window.on('close', (event) => {
    if (!quitting) {
      event.preventDefault()
      window?.hide()
    }
  })
  void window.loadURL(rendererUrl)
}

const quitFailures: Record<string, [string, string]> = {
  CLI_CHECK_STOP_UNCERTAIN: [
    'CLI 检查可能仍在运行，请稍后再次退出。',
    'A CLI check may still be running. Try quitting again in a moment.',
  ],
  STATE_UNCERTAIN: [
    '有一次执行无法确认是否已经结束。请打开对应对话，确认进程已结束后再退出。',
    'A run could not be confirmed as ended. Open its conversation, confirm the process has ended, then quit again.',
  ],
}

const quitFailureText = (message: string, english: boolean): string =>
  quitFailures[message.split(':')[0] ?? '']?.[english ? 1 : 0] ??
  (message || (english ? 'Linepin could not stop.' : '停止失败'))

const reportQuitFailure = (error: unknown) => {
  const message = error instanceof Error ? error.message : ''
  const english = language === 'en'
  return dialog.showMessageBox({
    type: 'error',
    title: english ? 'Linepin is still open' : '尚未完全退出',
    message: quitFailureText(message, english),
  })
}

const quit = async (): Promise<void> => {
  if (quitPending) return
  quitPending = true
  try {
    await host?.stop()
    notifications.stop()
    quitting = true
    tray?.destroy()
    app.quit()
  } catch (error) {
    window?.show()
    await reportQuitFailure(error)
  } finally {
    quitPending = false
  }
}

const diagnosticReports = new DiagnosticReports({
  client: () => {
    if (!host) throw new Error('内核未启动')
    return host.client
  },
  window: () => window,
  root,
  desktop: {
    version: app.getVersion(),
    electron: process.versions.electron ?? 'unknown',
    chromium: process.versions.chrome ?? 'unknown',
  },
  credentialsAvailable: encryption.available,
})

ipcMain.handle('weftpilot:diagnostics', async (event) => {
  if (
    event.sender !== window?.webContents ||
    event.senderFrame !== window.webContents.mainFrame ||
    event.senderFrame.url !== rendererUrl
  ) {
    throw new Error('不允许的 IPC 来源')
  }
  return diagnosticReports.query()
})

ipcMain.handle('weftpilot:exportDiagnostics', async (event, input: unknown) => {
  if (
    event.sender !== window?.webContents ||
    event.senderFrame !== window.webContents.mainFrame ||
    event.senderFrame.url !== rendererUrl
  )
    throw new Error('不允许的 IPC 来源')
  return diagnosticReports.export(input)
})

const notifications = new DesktopNotifications({
  userData: app.getPath('userData'),
  rendererUrl,
  window: () => window,
  client: () => {
    if (!host) throw new Error('KERNEL_STOPPED')
    return host.client
  },
})
notifications.register()
const nativeUi = {
  window: () => window,
  tray: () => tray,
  quit,
  rendererUrl,
  languageChanged: (value: 'zh-CN' | 'en') => {
    language = value
    notifications.language(value)
  },
}
registerAppearance(nativeUi)

registerWorkflowBridge({
  controller: () => {
    if (!host) throw new Error('内核未启动')
    return host
  },
  window: () => window,
  rendererUrl,
  vault: () => {
    if (!modelVault) throw new Error('CREDENTIAL_STORAGE_UNAVAILABLE')
    return modelVault
  },
  feishuVault: () => {
    if (!feishuVault) throw new Error('CREDENTIAL_STORAGE_UNAVAILABLE')
    return feishuVault
  },
  client: () => {
    if (!host) throw new Error('内核未启动')
    return host.client
  },
})

if (ownsInstance)
  void app
    .whenReady()
    .then(() => {
      // 与NSIS正式/隔离验证安装器的有限身份一致，不注册额外协议或修改系统通知设置。
      if (process.platform === 'win32')
        app.setAppUserModelId(
          app.getName() === 'LinepinValidation'
            ? 'io.linepin.desktop.validation'
            : 'io.linepin.desktop',
        )
      modelVault = new ModelVault(join(app.getPath('userData'), 'credentials/models'), encryption)
      feishuVault = new FeishuVault(join(app.getPath('userData'), 'credentials/feishu'), encryption)
      host = createController(modelVault, feishuVault)
      if (process.platform === 'darwin') app.dock?.setIcon(brandIcon('app-icon.png'))
      createWindow()
      const image = nativeImage.createFromPath(brandIcon('tray.png'))
      tray = new Tray(image.resize({ width: 20, height: 20 }))
      tray.setToolTip('Linepin · 拾线')
      tray.on('double-click', () => window?.show())
      setNativeMenus(nativeUi, 'zh-CN')
      notifications.start()
    })
    .catch(async (error: unknown) => {
      await dialog.showMessageBox({
        type: 'error',
        message: error instanceof Error ? error.message : '内核启动失败',
      })
      quitting = true
      app.quit()
    })

app.on('before-quit', (event) => {
  if (!quitting) {
    event.preventDefault()
    void quit()
  }
})
app.on('second-instance', () => window?.show())
app.on('activate', () => window?.show())
app.on('window-all-closed', () => {
  /* 窗口关闭后保留宿主与工具进程。 */
})

const createController = (vault: ModelVault, feishu: FeishuVault): KernelController => {
  const lock = JSON.parse(readFileSync(join(root, 'kernel-lock.json'), 'utf8')) as {
    sourceCommit: string
  }
  return new KernelController({
    userData: app.getPath('userData'),
    sourceCommit: lock.sourceCommit,
    createHost: (dataDirectory, silent) =>
      new KernelHost({ root, dataDirectory, silent, vault, feishuVault: feishu }),
  })
}
