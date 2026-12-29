import { dialog } from 'electron'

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

export const reportQuitFailure = (error: unknown, english: boolean) => {
  const message = error instanceof Error ? error.message : ''
  return dialog.showMessageBox({
    type: 'error',
    title: english ? 'Linepin is still open' : '尚未完全退出',
    message: quitFailureText(message, english),
  })
}

/** 内核已经不在，CLI 可能仍在运行；如实说明后由用户决定，避免应用无法退出。 */
export const confirmQuitAfterCrash = async (english: boolean): Promise<boolean> => {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    message: english ? 'Quit without confirming?' : '无法确认执行是否已停止，仍要退出吗？',
    detail: english
      ? 'The kernel stopped unexpectedly. A CLI it started may still be running. Linepin will check when you open it again.'
      : '内核已意外停止，它启动的 CLI 可能仍在运行。下次打开时会重新核对这些执行。',
    buttons: english ? ['Cancel', 'Quit anyway'] : ['取消', '仍要退出'],
    defaultId: 0,
    cancelId: 0,
  })
  return response === 1
}
