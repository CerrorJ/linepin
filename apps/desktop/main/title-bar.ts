import { nativeTheme, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'

/** 与 shell.css 的 --titlebar-height、theme.css 的 --background 保持一致。 */
const height = 44
/** 按钮高 14px，在标题栏内垂直居中；左侧与侧栏图标对齐。 */
const trafficLights = { x: 20, y: (height - 14) / 2 }
const colors = () =>
  nativeTheme.shouldUseDarkColors
    ? { color: '#141619', symbolColor: '#eceef2' }
    : { color: '#f8f9fb', symbolColor: '#1c2028' }

/**
 * 标题栏与内容连成一体，窗口按钮仍由系统绘制，贴靠、缩放等系统行为不变。
 * Linux 各桌面环境的窗口按钮不一致，保留系统标题栏。
 */
export const titleBarOptions = (): BrowserWindowConstructorOptions => {
  const backgroundColor = colors().color
  if (process.platform === 'darwin')
    return { titleBarStyle: 'hidden', trafficLightPosition: trafficLights, backgroundColor }
  if (process.platform !== 'win32') return { backgroundColor }
  return { titleBarStyle: 'hidden', titleBarOverlay: { ...colors(), height }, backgroundColor }
}

/** 主题变化后，系统绘制的窗口按钮不会自动换色，需要主动更新。 */
export const syncTitleBar = (window: BrowserWindow | undefined): void => {
  if (process.platform !== 'win32' || !window || window.isDestroyed()) return
  window.setTitleBarOverlay({ ...colors(), height })
}
