import { ipcMain, nativeTheme } from 'electron'
import { z } from 'zod'
import { setNativeMenus, type NativeMenuUi } from './native-menus'
import { syncTitleBar } from './title-bar'

const appearanceSchema = z
  .object({ language: z.enum(['zh-CN', 'en']), theme: z.enum(['system', 'light', 'dark']) })
  .strict()
interface NativeUi extends NativeMenuUi {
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
