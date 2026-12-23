import type { Run, Schedule, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskRuns } from './task-run-history'

/** 对话中创建的计划归到创建时正在进行的那次执行；没有更早的执行时不归属。 */
export const schedulesFromRun = (
  state: Pick<WorkspaceSnapshot, 'schedules' | 'runs'>,
  task: Pick<Task, 'id'>,
  run: Pick<Run, 'id'>,
): Schedule[] => {
  const runs = taskRuns(state, task.id)
  return state.schedules.filter(
    (schedule) =>
      schedule.sourceTaskId === task.id &&
      runs.filter((item) => item.createdAt <= schedule.createdAt).at(-1)?.id === run.id,
  )
}
