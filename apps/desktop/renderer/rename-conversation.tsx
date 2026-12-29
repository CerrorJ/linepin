import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Task } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'

interface RenameContext {
  task: Task
  actions: WorkspaceActions
}

/** 菜单关闭后才打开对话框，因此由调用方控制显示，不自带触发按钮。 */
export const RenameConversation = ({ closed, ...props }: RenameContext & { closed: () => void }) =>
  createPortal(
    <CreateDialog
      title="重命名对话"
      error={props.actions.error}
      autoOpen
      hideTrigger
      onClosed={closed}
    >
      {(close) => <RenameForm {...props} close={close} />}
    </CreateDialog>,
    document.body,
  )

const RenameForm = ({ task, actions, close }: RenameContext & { close: () => void }) => {
  const { t } = useI18n()
  const [title, setTitle] = useState(task.title)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const next = title.trim()
    if (!next || actions.busy) return
    if (next === task.title) return close()
    const receipt = await actions.execute({
      type: 'task.rename',
      taskId: task.id,
      expectedVersion: task.version,
      title: next,
    })
    if (receipt) close()
  }
  return (
    <form onSubmit={(event) => void submit(event)}>
      <label>
        {t('对话标题')}
        <input
          required
          autoFocus
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <button className="primary" disabled={actions.busy || !title.trim()}>
        {t('保存')}
      </button>
    </form>
  )
}
