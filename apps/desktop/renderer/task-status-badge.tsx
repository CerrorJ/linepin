import type { Run, Task } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { runNeedsRecovery } from './task-views'
import { taskStatusText } from './task-display'

export const TaskStatusBadge = ({ task, run }: { task: Task; run: Run | undefined }) => {
  const { t } = useI18n()
  const attention = !['done', 'in_review'].includes(task.status) && runNeedsRecovery(run)
  return (
    <span
      className={`task-status ${task.status}`}
      data-attention={attention}
      data-run-status={run?.status}
    >
      {t(taskStatusText(task, run))}
    </span>
  )
}
