import { useEffect } from 'react'
import type { Run, Task } from '@linepin/agent-team-kernel/protocol'
import { isCompacting } from './compaction'
import { useLaunchRequests } from './launch-requests'

/** 对话能否启动，以及用户是否已经表达过启动意图。 */
export const useRunLaunch = (task: Task, run: Run | undefined) => {
  const launches = useLaunchRequests()
  // 团队成员由负责人派活，不能单独启动；停止仍然可用。
  const startable =
    !task.dispatch &&
    !isCompacting(task) &&
    task.status === 'ready' &&
    (!run || run.processState === 'confirmed_ended')
  const requested = launches.requested(task.id)
  // 内核已建 Run 后立即清除意图，避免该 Run 失败回到可启动时被自动重试。
  useEffect(() => {
    if (requested && !startable) launches.settle(task.id)
  }, [requested, startable, launches, task.id])
  return {
    startable,
    requested,
    request: () => launches.request(task.id),
    settle: () => launches.settle(task.id),
  }
}
