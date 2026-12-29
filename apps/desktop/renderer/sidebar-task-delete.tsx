import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Task } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import { Menu } from './menu'
import { RenameConversation } from './rename-conversation'
import type { WorkspaceActions } from './use-workspace'

/** 侧栏对话的“⋯”菜单：重命名与从列表移除。 */
export const SidebarTaskDelete = ({ task, actions }: { task: Task; actions: WorkspaceActions }) => {
  const { t } = useI18n()
  const [basis, setBasis] = useState<Task>()
  const [renaming, setRenaming] = useState(false)
  return (
    <>
      <Menu
        label={`${t('对话操作')} · ${task.title}`}
        items={[
          { label: t('重命名'), icon: 'edit', select: () => setRenaming(true) },
          { label: t('从列表移除'), icon: 'trash', danger: true, select: () => setBasis(task) },
        ]}
      />
      {renaming && (
        <RenameConversation task={task} actions={actions} closed={() => setRenaming(false)} />
      )}
      {basis &&
        createPortal(
          <CreateDialog
            title="从列表移除"
            error={actions.error}
            autoOpen
            hideTrigger
            onClosed={() => setBasis(undefined)}
          >
            {(close) => <DeleteForm task={basis} actions={actions} close={close} />}
          </CreateDialog>,
          document.body,
        )}
    </>
  )
}

const DeleteForm = ({
  task,
  actions,
  close,
}: {
  task: Task
  actions: WorkspaceActions
  close: () => void
}) => {
  const { t } = useI18n()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (actions.busy) return
    const form = event.currentTarget
    const result = await actions.execute({
      type: 'task.archive',
      taskId: task.id,
      expectedVersion: task.version,
    })
    if (!result) return
    if (form.isConnected) close()
    focusProject(task.projectId)
  }
  return (
    <form onSubmit={(event) => void submit(event)}>
      <p>
        <strong>{task.title}</strong>
      </p>
      <p>
        {t(
          task.purpose === 'team_parent'
            ? '团队对话及其子任务将从列表移除。执行记录和项目文件会保留。'
            : '对话将从列表移除。执行记录和项目文件会保留。',
        )}
      </p>
      <button
        type="submit"
        className="danger"
        disabled={actions.busy || !actions.snapshotAvailable}
      >
        {t('确认移除')}
      </button>
    </form>
  )
}

const focusProject = (projectId: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLButtonElement>(
        `[data-sidebar-project-id="${projectId}"] .sidebar-project-open`,
      )
      ?.focus(),
  )
