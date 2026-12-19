import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskGroups } from './task-views'

export type SidebarTaskState = 'running' | 'attention' | 'failed' | 'idle' | 'done'

export const sidebarStateLabels: Record<SidebarTaskState, string> = {
  running: '运行中',
  attention: '需要你处理',
  failed: '上次执行未成功',
  idle: '未开始',
  done: '已完成',
}

// 所有者主动停止或取消不算失败；失败与中断同时也计入“需要你处理”。
const unsuccessful = new Set<Run['status']>(['failed', 'interrupted'])

/**
 * 侧栏圆点的状态：任务仍可执行而最近一次执行失败或中断时标红；其余需要所有者处理的标橙，再其次是运行中。
 * 只读投影，判定规则沿用“需要你处理”页的 taskGroups，避免两处口径不一致。
 */
export const sidebarTaskStates = (
  state: Pick<WorkspaceSnapshot, 'tasks' | 'runs' | 'humanRequests'>,
): Map<string, SidebarTaskState> => {
  const groups = taskGroups(state)
  const attention = new Set(
    groups.pending.flatMap((task) =>
      task.parentTaskId ? [task.id, task.parentTaskId] : [task.id],
    ),
  )
  const running = new Set(groups.running.map((task) => task.id))
  const latest = latestRunStatus(state.runs)
  const states = new Map<string, SidebarTaskState>()
  for (const task of groups.all)
    states.set(task.id, taskState(task, { attention, running, latest }))
  return states
}

const taskState = (
  task: Task,
  sets: { attention: Set<string>; running: Set<string>; latest: Map<string, Run['status']> },
): SidebarTaskState => {
  const status = sets.latest.get(task.id)
  if (task.status === 'ready' && status && unsuccessful.has(status)) return 'failed'
  if (sets.attention.has(task.id)) return 'attention'
  if (sets.running.has(task.id) || task.status === 'in_progress') return 'running'
  return task.status === 'done' ? 'done' : 'idle'
}

const latestRunStatus = (runs: Pick<Run, 'taskId' | 'attempt' | 'status'>[]) => {
  const latest = new Map<string, { attempt: number; status: Run['status'] }>()
  for (const run of runs) {
    const previous = latest.get(run.taskId)
    if (!previous || previous.attempt < run.attempt)
      latest.set(run.taskId, { attempt: run.attempt, status: run.status })
  }
  return new Map([...latest].map(([id, value]) => [id, value.status]))
}
