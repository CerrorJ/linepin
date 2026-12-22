import { ipcMain, Menu, nativeTheme, type BrowserWindow, type Tray } from 'electron'
import { z } from 'zod'
import { syncTitleBar } from './title-bar'

const appearanceSchema = z
  .object({ language: z.enum(['zh-CN', 'en']), theme: z.enum(['system', 'light', 'dark']) })
  .strict()
interface NativeUi {
  window: () => BrowserWindow | undefined
  tray: () => Tray | undefined
  quit: () => Promise<void>
  rendererUrl: string
  languageChanged?: (language: 'zh-CN' | 'en') => void
}

/** 主题和菜单属于系统桥接；不会写入或改变业务状态。 */
export const registerAppearance = (ui: NativeUi): void => {
  nativeTheme.on('updated', () => syncTitleBar(ui.window()))
  ipcMain.handle('weftpilot:appearance', (event, raw: unknown) => {
    const window = ui.window()
    if (
      !window ||
      event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame ||
      event.senderFrame.url !== ui.rendererUrl
    )
      throw new Error('不允许的 IPC 来源')
    const value = appearanceSchema.parse(raw)
    nativeTheme.themeSource = value.theme
    setNativeMenus(ui, value.language)
    ui.languageChanged?.(value.language)
  })
}

export const setNativeMenus = (ui: NativeUi, language: 'zh-CN' | 'en'): void => {
  const label = (zh: string, en: string) => (language === 'en' ? en : zh)
  const quit = {
    label: label('完全退出', 'Quit Linepin'),
    accelerator: 'CmdOrCtrl+Q',
    click: () => {
      void ui.quit()
    },
  }
  ui.tray()?.setContextMenu(
    Menu.buildFromTemplate([
      { label: label('打开拾线', 'Open Linepin'), click: () => ui.window()?.show() },
      quit,
    ]),
  )
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: label('拾线', 'Linepin'), submenu: [quit] },
      {
        label: label('编辑', 'Edit'),
        submenu: [
          { role: 'undo', label: label('撤销', 'Undo') },
          { role: 'redo', label: label('重做', 'Redo') },
          { role: 'cut', label: label('剪切', 'Cut') },
          { role: 'copy', label: label('复制', 'Copy') },
          { role: 'paste', label: label('粘贴', 'Paste') },
          { role: 'selectAll', label: label('全选', 'Select All') },
        ],
      },
    ]),
  )
  // Windows/Linux窗口不显示菜单栏；保留共享退出动作供托盘及macOS系统菜单使用。
  if (process.platform !== 'darwin') ui.window()?.removeMenu()
}
