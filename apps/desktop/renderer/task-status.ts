import type { Run, Task } from '@linepin/agent-team-kernel/protocol'

export const taskLabels: Record<Task['status'], string> = {
  ready: '未开始',
  in_progress: '运行中',
  in_review: '待验收',
  done: '已完成',
}

/** 进程状态未知优先呈现；不能用任务阶段掩盖未确认结束的执行。 */
export const runLabel = (
  run: Pick<Run, 'status' | 'processState'> & Partial<Pick<Run, 'failureCode'>>,
): string => {
  if (run.processState === 'uncertain') return '状态待确认'
  if (
    run.status === 'failed' &&
    (run.failureCode === 'RUN_TASK_INCOMPLETE' || run.failureCode === 'RUN_TOOL_DENIED')
  )
    return '本轮未完成'
  const labels: Record<Run['status'], string> = {
    queued: '排队中',
    preparing: '准备中',
    running: '运行中',
    waiting_input: '待你回答',
    waiting_approval: '待你确认',
    waiting_team: '成员执行中',
    stopping: '停止中',
    stopped: '已停止',
    succeeded: '已返回结果',
    failed: '失败',
    cancelled: '已取消',
    interrupted: '已中断',
  }
  return labels[run.status]
}
