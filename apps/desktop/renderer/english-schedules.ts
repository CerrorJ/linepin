export const englishSchedules: Record<string, string> = {
  定时任务: 'Scheduled tasks',
  定时任务操作: 'Scheduled task actions',
  新建定时任务: 'New scheduled task',
  编辑定时任务: 'Edit scheduled task',
  删除定时任务: 'Delete scheduled task',
  '到点自动执行，每一轮都接在同一段对话里。':
    'Runs automatically on time. Every round continues the same conversation.',
  '关闭窗口后照常执行。完全退出应用期间不执行，错过的时间不补跑。':
    'Tasks keep running after you close the window. Nothing runs while the app is fully quit, and missed times are not made up.',
  还没有定时任务: 'No scheduled tasks yet',
  '适合每天的巡检、每周的汇总，或者稍后再做的一件事。':
    'Good for a daily check, a weekly summary, or something to do later.',
  要做什么: 'What to do',
  '例如：检查昨天的提交，列出可能的问题':
    "For example: review yesterday's commits and list possible problems",
  由谁执行: 'Run with',
  执行时间: 'When to run',
  重复方式: 'Repeat',
  每天: 'Every day',
  每周: 'Every week',
  固定间隔: 'At an interval',
  只执行一次: 'Once',
  'Cron 表达式': 'Cron expression',
  间隔: 'Every',
  单位: 'Unit',
  分钟: 'Minutes',
  小时: 'Hours',
  星期: 'Days of the week',
  周一: 'Mon',
  周二: 'Tue',
  周三: 'Wed',
  周四: 'Thu',
  周五: 'Fri',
  周六: 'Sat',
  周日: 'Sun',
  工作日: 'Weekdays',
  '、': ', ',
  '每 N 小时': 'Every N h',
  '每 N 分钟': 'Every N min',
  '五段写法：分 时 日 月 周。时区': 'Five fields: minute, hour, day, month, weekday. Time zone',
  立即执行一次: 'Run now',
  下次执行: 'Next run',
  更早的执行: 'Earlier runs',
  查看对话: 'Open conversation',
  已开启: 'On',
  已暂停: 'Paused',
  已跳过: 'Skipped',
  未完成: 'Not completed',
  '到点时应用没有运行。': 'The app was not running at that time.',
  '上一轮还没有结束。': 'The previous round had not finished.',
  '对话正在执行其他内容。': 'The conversation was busy with another run.',
  '执行被停止。': 'The run was stopped.',
  '执行在开始前被取消。': 'The run was cancelled before it started.',
  '应用退出，执行被中断。': 'The app quit and interrupted the run.',
  '项目有未提交的改动，请先提交或保存。':
    'The project has uncommitted changes. Commit or stash them first.',
  '开始前项目又有了新提交，下一轮会用最新代码。':
    'New commits arrived just before the run. The next round will use the latest code.',
  '以后不再自动执行，执行记录会一并删除。已有的对话会保留。':
    'It will no longer run, and its run records are deleted. Existing conversations are kept.',
  定时执行: 'Scheduled run',
}

export const scheduleErrors: Record<string, [string, string]> = {
  SCHEDULE_RULE_INVALID: [
    '执行时间的写法无效，或不会再触发，请检查后重试。',
    'The timing is invalid or will never occur. Check it and try again.',
  ],
  SCHEDULE_TIME_PAST: [
    '执行时间已过，请选择之后的时间。',
    'That time has passed. Choose a later time.',
  ],
}
