import { dialog, type BrowserWindow } from 'electron'

const quiet = 60_000

/** 界面进程崩溃不影响内核里的执行：重新载入即可；一分钟内再次崩溃则先询问。 */
export const recoverWindow = (window: BrowserWindow, english: () => boolean): void => {
  let last = 0
  window.webContents.on('render-process-gone', (_event, details) => {
    if (details.reason === 'clean-exit' || window.isDestroyed()) return
    const repeated = Date.now() - last < quiet
    last = Date.now()
    if (repeated) void ask(window, english())
    else window.webContents.reload()
  })
}

const ask = async (window: BrowserWindow, english: boolean): Promise<void> => {
  await dialog.showMessageBox(window, {
    type: 'error',
    message: english ? 'The window stopped working again' : '界面再次停止响应',
    detail: english
      ? 'Runs continue in the background. Reload the window to keep going.'
      : '正在进行的执行不受影响。重新载入界面后可以继续。',
    buttons: [english ? 'Reload' : '重新载入'],
  })
  if (!window.isDestroyed()) window.webContents.reload()
}
