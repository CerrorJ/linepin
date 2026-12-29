/** 崩溃恢复、通知引导、更新与反馈的界面文案。 */
export const englishSystem: Record<string, string> = {
  这个页面出错了: 'Something went wrong on this page',
  '正在进行的执行不受影响。可以重试，或重新载入整个界面。':
    'Runs in progress are not affected. Try again, or reload the window.',
  重新载入界面: 'Reload window',
  '执行内核意外退出，正在重新启动…': 'The kernel stopped unexpectedly. Restarting…',
  '执行内核多次意外退出，已停止自动重启。数据没有丢失。':
    'The kernel keeps stopping, so automatic restarts are off. Your data is intact.',
  重新启动内核: 'Restart kernel',
  '执行内核意外退出后已重新启动。当时正在进行的执行请打开对话核对。':
    'The kernel stopped unexpectedly and has restarted. Open any conversation that was running to check it.',
  知道了: 'Got it',
  '需要你确认、等待验收或执行失败时，用系统通知提醒你？':
    'Get a system notification when something needs your approval, is ready to review, or fails?',
  '没有开启成功，请到“设置 › 通知与后台”重试。':
    'Notifications could not be turned on. Try again in Settings › Notifications.',
  开启通知: 'Turn on notifications',
  不用: 'No thanks',
  '拾线 N 已发布。': 'Linepin N is available.',
  查看并下载: 'View and download',
  稍后: 'Later',
  后台运行: 'Running in the background',
  '设置没有保存，请重试。': 'The setting was not saved. Try again.',
  执行期间防止电脑自动睡眠: 'Keep the computer awake during runs',
  登录系统后自动打开拾线: 'Open Linepin when you sign in',
  '定时任务只在拾线运行且电脑没有睡眠时触发。合上笔记本屏幕仍会睡眠。':
    'Scheduled tasks only start while Linepin is open and the computer is awake. Closing a laptop lid still puts it to sleep.',
  更新: 'Updates',
  每天检查一次新版本: 'Check for a new version once a day',
  '只向 GitHub 查询最新版本号，不发送项目或对话内容。':
    'Only asks GitHub for the latest version number. No project or conversation content is sent.',
  检查更新: 'Check for updates',
  '正在检查…': 'Checking…',
  '已是最新版本。': 'You have the latest version.',
  '还没有公开发布的版本。': 'No version has been published yet.',
  '没有查到，请检查网络后重试。': 'Could not check. Check your connection and try again.',
  反馈: 'Feedback',
  反馈问题: 'Report a problem',
  '反馈会在浏览器中打开公开的 GitHub 页面，请不要填写密钥或私有代码。诊断报告只包含上面这些环境信息，不含对话、代码或凭据，需要时请自行附上。':
    'Feedback opens a public GitHub page in your browser, so leave out secrets and private code. The diagnostic report only contains the environment details above, with no conversations, code or credentials. Attach it yourself if it helps.',
  导出诊断报告: 'Export diagnostic report',
  '诊断报告已导出。': 'Diagnostic report exported.',
  '诊断已过期，请重新检测后再导出。': 'These diagnostics have expired. Check again, then export.',
  '操作没有完成，请重试。': 'That did not finish. Try again.',
}
