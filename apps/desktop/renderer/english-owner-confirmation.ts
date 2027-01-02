/** 需要所有者核对的事项：进程对账、目录变化、恢复后的飞书关联与内核降级。 */
export const englishOwnerConfirmation: Record<string, string> = {
  确认执行已结束: 'Confirm the run has ended',
  无法确认上次执行是否已经结束: 'Linepin cannot confirm that the previous run ended',
  '为避免两个进程同时改动文件，新的执行已暂停。请核对下面的执行是否还在运行。':
    'New runs are paused so two processes do not change files at once. Check whether this run is still active.',
  执行者: 'Executor',
  '我已核对，这次执行的 CLI 和它启动的程序都已结束。':
    'I checked: the CLI for this run and every program it started have ended.',
  '备注（可选）': 'Note (optional)',
  '正在核对进程…': 'Checking the process…',
  确认已结束: 'Confirm it has ended',
  '正在检查项目文件夹…': 'Checking the project folder…',
  确认项目文件夹: 'Confirm project folder',
  项目文件夹已指向其他位置: 'The project folder now points somewhere else',
  项目文件夹已被替换: 'The project folder was replaced',
  '这个路径下现在是另一个文件夹。确认后，执行会直接改动其中的文件。':
    'A different folder is now at this path. After you confirm, runs will change the files in it.',
  请确认项目文件夹位置: 'Confirm the project folder location',
  '原文件夹可能被移动、替换或改成了链接。确认后，执行会直接改动下面这个文件夹。':
    'The original folder may have been moved, replaced or turned into a link. After you confirm, runs will change files in the folder below.',
  '这个项目登记时还没有记录文件夹身份。确认后，文件夹被替换时会先提醒你。':
    'This project was added before folder identity was recorded. Once confirmed, Linepin will warn you if the folder is replaced.',
  登记路径: 'Registered path',
  实际位置: 'Actual location',
  确认使用此文件夹: 'Use this folder',
  工作台私聊: 'Workspace direct chat',
  角色私聊: 'Role direct chat',
  备份里有飞书关联: 'This backup contains Feishu links',
  '恢复后这些关联先保持断开，由你逐项确认后才继续同步。':
    'After the restore these links stay disconnected until you confirm each one.',
  可继续更新的旧消息: 'Earlier messages that can still update',
  送达情况不明的旧消息: 'Earlier messages with unknown delivery',
  确认恢复的飞书关联: 'Confirm restored Feishu links',
  '以下关联来自备份，目前保持断开。确认后只同步之后的变化，不回放旧状态；送达情况不明的旧消息不会自动补发。':
    'These links came from the backup and are disconnected. Once confirmed, only later changes sync. Earlier states are not replayed, and messages with unknown delivery are not resent automatically.',
  继续同步所选关联: 'Resume selected links',
  需要核对的话题: 'Topics to check',
  '不确定下列话题的消息是否已经发到群里。请先在群里查看；重新发送可能产生重复消息。':
    'It is unclear whether messages for these topics reached the group. Check the group first; sending again may create duplicates.',
  '群里没有，重新发送': 'Not in the group. Send again',
  '保存执行状态时出错，已暂停新的执行。正在运行的任务仍可停止；请检查磁盘空间，然后完全退出并重新打开应用。':
    'Run state could not be saved, so new runs are paused. Active runs can still be stopped. Check disk space, then quit and reopen the app.',
  '从备份恢复的飞书关联尚未确认，目前不会同步。请到“设置 › 数据与备份”确认。':
    'Feishu links restored from a backup are not confirmed and will not sync. Confirm them in Settings › Data & backup.',
  '上次执行被中断，没有完成。': 'The previous run was interrupted.',
  '项目文件夹已指向其他位置，请重新执行并确认文件夹。':
    'The project folder now points somewhere else. Run again and confirm the folder.',
  '项目文件夹已移动或不可访问，请恢复后重试。':
    'The project folder was moved or is not accessible. Restore it and try again.',
  '读取安全凭据的请求较多，请稍后重试。': 'Too many credential requests. Try again shortly.',
  'CLI 报告任务尚未完成。工作区改动已保留。':
    'The CLI reported incomplete work. Workspace changes are preserved.',
  '有工具请求被拒绝，执行结果需要核对。工作区改动已保留。':
    'A tool request was denied. Review the result. Workspace changes are preserved.',
  本轮未完成: 'Run incomplete',
  'CLI 没有完整提交需要你处理的请求。': 'The CLI did not finish submitting its request.',
  'CLI 提交的请求格式不正确。': 'The CLI submitted an invalid request.',
  正在重试: 'Retrying',
  发送失败: 'Failed',
  结果待核对: 'Unconfirmed',
}

export const ownerConfirmationErrors: Record<string, [string, string]> = {
  RUN_PROCESS_ALIVE: [
    '这次执行的进程仍在运行。请先结束它，再确认。',
    'A process from this run is still active. End it first, then confirm.',
  ],
  RUN_NOT_UNCERTAIN: [
    '这次执行已经有明确结果，无需再确认。',
    'This run already has a known result. No confirmation is needed.',
  ],
  SCHEDULER_DEGRADED: [
    '内核已暂停新的执行，请完全退出并重新打开应用。',
    'New runs are paused. Quit and reopen the app.',
  ],
  PROJECT_DIRECTORY_CHANGED: [
    '项目文件夹已指向其他位置，请核对并确认后再执行。',
    'The project folder now points somewhere else. Check and confirm it before running.',
  ],
  PROJECT_DIRECTORY_UNAVAILABLE: [
    '项目文件夹已移动或不可访问，请恢复后重试。',
    'The project folder was moved or is not accessible. Restore it and try again.',
  ],
  CREDENTIAL_CHANNEL_BUSY: [
    '安全凭据请求较多，请稍后重试。',
    'Too many credential requests. Try again shortly.',
  ],
  KERNEL_SILENT: [
    '工作台正在切换数据，请稍候。',
    'The workspace is switching data. Wait a moment.',
  ],
  BACKUP_RESTORE_MISMATCH: [
    '恢复记录与当前操作不一致，未做改动。',
    'The restore record does not match this operation. Nothing was changed.',
  ],
  FEISHU_RESTORE_UNCONFIRMED: [
    '此飞书关联来自备份，请先到“设置 › 数据与备份”确认。',
    'This Feishu link came from a backup. Confirm it in Settings › Data & backup first.',
  ],
  RUN_INTERRUPTED: [
    '上次执行被中断，可以重新执行。',
    'The previous run was interrupted. You can run it again.',
  ],
  HUMAN_REQUEST_INCOMPLETE: [
    'CLI 没有完整提交需要你处理的请求，执行已停止，可以重新执行。',
    'The CLI did not finish submitting its request, so the run stopped. You can run it again.',
  ],
  HUMAN_REQUEST_INVALID: [
    'CLI 提交的请求格式不正确，执行已停止，可以重新执行。',
    'The CLI submitted an invalid request, so the run stopped. You can run it again.',
  ],
}
