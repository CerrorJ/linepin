import { useState } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { canCompact } from './compaction'
import { hasComposer } from './composer-mode'
import { FollowUp, canFollowUp } from './follow-up'
import { Menu, type MenuItem } from './menu'
import { useI18n } from './preferences'
import { RenameConversation } from './rename-conversation'
import type { WorkspaceActions } from './use-workspace'

interface MenuContext {
  task: Task
  run: Run | undefined
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
}

type MenuDialog = 'rename' | 'followUp'

/** 对话标题栏的低频操作；整理上下文也可以在输入框里用 /compact 触发。 */
export const ConversationMenu = (context: MenuContext) => {
  const { task, run, state, actions } = context
  const { t } = useI18n()
  const [dialog, setDialog] = useState<MenuDialog>()
  const compact: MenuItem = {
    label: t('整理上下文'),
    icon: 'spark',
    disabled: actions.busy || !canCompact(task, state),
    select: () =>
      void actions.execute({
        type: 'task.compact',
        taskId: task.id,
        expectedVersion: task.version,
      }),
  }
  const followUp: MenuItem = {
    label: t('换 CLI 或角色另开对话'),
    icon: 'plus',
    select: () => setDialog('followUp'),
  }
  return (
    <>
      <Menu
        label={t('当前对话操作')}
        items={[
          { label: t('重命名'), icon: 'edit', select: () => setDialog('rename') },
          ...(hasComposer(task) ? [compact] : []),
          ...(canFollowUp(task, run, state) ? [followUp] : []),
        ]}
      />
      <MenuDialogs {...context} dialog={dialog} closed={() => setDialog(undefined)} />
    </>
  )
}

const MenuDialogs = ({
  dialog,
  closed,
  task,
  run,
  actions,
  openTask,
}: MenuContext & { dialog: MenuDialog | undefined; closed: () => void }) => {
  if (dialog === 'rename')
    return <RenameConversation task={task} actions={actions} closed={closed} />
  if (dialog === 'followUp' && run)
    return <FollowUp task={task} run={run} actions={actions} openTask={openTask} closed={closed} />
  return null
}
