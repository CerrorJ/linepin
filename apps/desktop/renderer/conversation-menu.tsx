import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { canCompact } from './compaction'
import { hasComposer } from './composer-mode'
import { Menu } from './menu'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'

/** 对话标题栏的低频操作；整理上下文也可以在输入框里用 /compact 触发。 */
export const ConversationMenu = ({
  task,
  state,
  actions,
}: {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  if (!hasComposer(task)) return null
  return (
    <Menu
      label={t('当前对话操作')}
      items={[
        {
          label: t('整理上下文'),
          icon: 'spark',
          disabled: actions.busy || !canCompact(task, state),
          select: () =>
            void actions.execute({
              type: 'task.compact',
              taskId: task.id,
              expectedVersion: task.version,
            }),
        },
      ]}
    />
  )
}
