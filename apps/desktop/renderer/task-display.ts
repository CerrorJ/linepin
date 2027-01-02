import type { Run, Task } from '@linepin/agent-team-kernel/protocol'
import { taskLabels, runLabel } from './task-status'
import { isFixedPlanTeam } from './team-progress'
export { latestTaskRun } from '../../../packages/kernel-client/task-projection'

export const taskStatusText = (
  task: Task,
  run: (Pick<Run, 'status' | 'processState'> & Partial<Pick<Run, 'failureCode'>>) | undefined,
): string => {
  if (task.status === 'done' || task.status === 'in_review') return taskLabels[task.status]
  if (run) return runLabel(run)
  if (isFixedPlanTeam(task) && task.status === 'in_progress') return '等待子任务'
  return task.status === 'in_progress' ? '等待执行状态' : taskLabels[task.status]
}
