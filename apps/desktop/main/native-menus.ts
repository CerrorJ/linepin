import { app, Menu, type BrowserWindow, type MenuItemConstructorOptions, type Tray } from 'electron'
import type { MenuAction } from '../../../packages/system-bridge/desktop-contract'

export interface NativeMenuUi {
  window: () => BrowserWindow | undefined
  tray: () => Tray | undefined
  quit: () => Promise<void>
}

type Label = (zh: string, en: string) => string

/** 菜单动作交给页面执行，与界面按钮和快捷键走同一条路径。 */
const send = (ui: NativeMenuUi, action: MenuAction) => () => {
  ui.window()?.show()
  ui.window()?.webContents.send('weftpilot:menu', action)
}

export const setNativeMenus = (ui: NativeMenuUi, language: 'zh-CN' | 'en'): void => {
  const label: Label = (zh, en) => (language === 'en' ? en : zh)
  const quit = {
    id: 'quit',
    label: label('完全退出', 'Quit Linepin'),
    accelerator: 'CmdOrCtrl+Q',
    click: () => {
      void ui.quit()
    },
  }
  ui.tray()?.setContextMenu(
    Menu.buildFromTemplate([
      { label: label('打开拾线', 'Open Linepin'), click: () => ui.window()?.show() },
      { label: label('新对话', 'New conversation'), click: send(ui, 'create') },
      { type: 'separator' },
      quit,
    ]),
  )
  app.setAboutPanelOptions({
    applicationName: label('拾线', 'Linepin'),
    applicationVersion: app.getVersion(),
  })
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      appMenu(ui, label, quit),
      fileMenu(ui, label),
      editMenu(label),
      viewMenu(label),
      windowMenu(label),
    ]),
  )
  // Windows/Linux窗口不显示菜单栏；保留共享退出动作供托盘及macOS系统菜单使用。
  if (process.platform !== 'darwin') ui.window()?.removeMenu()
}

const appMenu = (
  ui: NativeMenuUi,
  label: Label,
  quit: MenuItemConstructorOptions,
): MenuItemConstructorOptions => ({
  label: label('拾线', 'Linepin'),
  submenu: [
    { role: 'about', label: label('关于拾线', 'About Linepin') },
    { type: 'separator' },
    { label: label('设置…', 'Settings…'), accelerator: 'CmdOrCtrl+,', click: send(ui, 'settings') },
    { type: 'separator' },
    { role: 'hide', label: label('隐藏拾线', 'Hide Linepin') },
    { role: 'hideOthers', label: label('隐藏其他', 'Hide Others') },
    { role: 'unhide', label: label('全部显示', 'Show All') },
    { type: 'separator' },
    quit,
  ],
})

const fileMenu = (ui: NativeMenuUi, label: Label): MenuItemConstructorOptions => ({
  label: label('文件', 'File'),
  submenu: [
    {
      label: label('新对话', 'New Conversation'),
      accelerator: 'CmdOrCtrl+N',
      click: send(ui, 'create'),
    },
    { type: 'separator' },
    { role: 'close', label: label('关闭窗口', 'Close Window') },
  ],
})

const editMenu = (label: Label): MenuItemConstructorOptions => ({
  label: label('编辑', 'Edit'),
  submenu: [
    { role: 'undo', label: label('撤销', 'Undo') },
    { role: 'redo', label: label('重做', 'Redo') },
    { type: 'separator' },
    { role: 'cut', label: label('剪切', 'Cut') },
    { role: 'copy', label: label('复制', 'Copy') },
    { role: 'paste', label: label('粘贴', 'Paste') },
    { role: 'selectAll', label: label('全选', 'Select All') },
  ],
})

const viewMenu = (label: Label): MenuItemConstructorOptions => ({
  label: label('显示', 'View'),
  submenu: [
    { role: 'resetZoom', label: label('实际大小', 'Actual Size') },
    { role: 'zoomIn', label: label('放大', 'Zoom In') },
    { role: 'zoomOut', label: label('缩小', 'Zoom Out') },
    { type: 'separator' },
    { role: 'togglefullscreen', label: label('进入或退出全屏', 'Toggle Full Screen') },
  ],
})

const windowMenu = (label: Label): MenuItemConstructorOptions => ({
  label: label('窗口', 'Window'),
  submenu: [
    { role: 'minimize', label: label('最小化', 'Minimize') },
    { role: 'zoom', label: label('缩放', 'Zoom') },
    { type: 'separator' },
    { role: 'front', label: label('前置全部窗口', 'Bring All to Front') },
  ],
})
