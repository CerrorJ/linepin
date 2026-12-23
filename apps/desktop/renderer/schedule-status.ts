import type { Schedule, ScheduleRun } from '@linepin/agent-team-kernel/protocol'
import { runFailureText } from './run-failure-text'

export const scheduleRunText: Record<ScheduleRun['status'], string> = {
  running: '执行中',
  succeeded: '已完成',
  failed: '未完成',
  skipped: '已跳过',
}

/** 执行中优先显示：暂停或已结束的计划也可能还有一轮没跑完。 */
export const scheduleState = (
  schedule: Pick<Schedule, 'status'>,
  runs: Pick<ScheduleRun, 'status'>[],
): { label: string; tone: string | undefined; running: boolean } => {
  if (runs.some((run) => run.status === 'running'))
    return { label: '执行中', tone: 'active', running: true }
  const label = { active: '已开启', paused: '已暂停', completed: '已结束' }[schedule.status]
  return { label, tone: schedule.status === 'active' ? 'success' : undefined, running: false }
}

const scheduleReasons: Record<string, string> = {
  SCHEDULE_MISSED: '到点时应用没有运行。',
  SCHEDULE_OVERLAP: '上一轮还没有结束。',
  RUN_ACTIVE: '对话正在执行其他内容。',
  RUN_STOPPED: '执行被停止。',
  RUN_CANCELLED: '执行在开始前被取消。',
  RUN_INTERRUPTED: '应用退出，执行被中断。',
  GIT_DIRTY: '项目有未提交的改动，请先提交或保存。',
  GIT_BASELINE_CHANGED: '开始前项目又有了新提交，下一轮会用最新代码。',
}

export const scheduleRunCode = (run: Pick<ScheduleRun, 'code'>): string =>
  run.code ? (scheduleReasons[run.code] ?? runFailureText(run.code)) : ''
