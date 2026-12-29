import { app, ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import {
  desktopPreferencesUpdateSchema,
  desktopStatusSchema,
  linkInputSchema,
} from '../../../packages/system-bridge/desktop-contract'
import type { DesktopPreferenceStore } from './desktop-preferences'
import { openExternalLink } from './external-link'
import { parseInput } from './input-validation'
import type { KernelController } from './kernel-controller'
import { feedbackUrl, type UpdateCheck } from './update-check'

interface DesktopBridgeOptions {
  window: () => BrowserWindow | undefined
  rendererUrl: string
  preferences: DesktopPreferenceStore
  updates: UpdateCheck
  controller: () => KernelController
}

/** 系统层面的命名操作，与业务命令分开；固定网址由宿主提供，不接受页面传入。 */
export const registerDesktopBridge = (options: DesktopBridgeOptions): void => {
  const handle = (name: string, action: (raw: unknown, window: BrowserWindow) => unknown): void =>
    ipcMain.handle(`weftpilot:desktop:${name}`, (event, raw: unknown) =>
      action(raw, assertSender(event, options)),
    )
  const { preferences, updates } = options

  handle('status', () => desktopStatus(preferences))
  handle('save', (raw) => {
    const { openAtLogin, ...patch } = parseInput(desktopPreferencesUpdateSchema, raw)
    if (openAtLogin !== undefined && loginSupported()) app.setLoginItemSettings({ openAtLogin })
    if (Object.keys(patch).length) preferences.save(patch as Parameters<typeof preferences.save>[0])
    return desktopStatus(preferences)
  })
  handle('kernel', () => options.controller().recovery.status())
  handle('restartKernel', async () => {
    await options.controller().recovery.retry()
    return options.controller().recovery.status()
  })
  handle('update', () => updates.status)
  handle('checkUpdate', () => updates.check())
  handle('openRelease', () => shell.openExternal(updates.releaseUrl()))
  handle('openFeedback', () => shell.openExternal(feedbackUrl))
  handle('openLink', (raw, window) => openExternalLink(window, parseInput(linkInputSchema, raw)))
}

/** 开发版登记的是 Electron 本身，不能当作拾线的登录项。 */
const loginSupported = () => app.isPackaged && process.platform !== 'linux'

const desktopStatus = (preferences: DesktopPreferenceStore) =>
  desktopStatusSchema.parse({
    ...preferences.read(),
    openAtLogin: loginSupported() && app.getLoginItemSettings().openAtLogin,
    loginSupported: loginSupported(),
  })

const assertSender = (
  event: IpcMainInvokeEvent,
  { window, rendererUrl }: DesktopBridgeOptions,
): BrowserWindow => {
  const current = window()
  if (
    !current ||
    event.sender !== current.webContents ||
    event.senderFrame !== current.webContents.mainFrame ||
    event.senderFrame.url !== rendererUrl
  )
    throw new Error('不允许的 IPC 来源')
  return current
}
