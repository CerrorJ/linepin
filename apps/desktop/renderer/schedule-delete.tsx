import type { FormEvent } from 'react'
import type { Schedule } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'

interface DeleteContext {
  schedule: Schedule
  actions: WorkspaceActions
}

export const ScheduleDelete = ({ closed, ...context }: DeleteContext & { closed: () => void }) => (
  <CreateDialog
    title="删除定时任务"
    error={context.actions.error}
    autoOpen
    hideTrigger
    onClosed={closed}
  >
    {(close) => <DeleteForm {...context} close={close} />}
  </CreateDialog>
)

const DeleteForm = ({ schedule, actions, close }: DeleteContext & { close: () => void }) => {
  const { t } = useI18n()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const { id, version: expectedVersion } = schedule
    if (await actions.execute({ type: 'schedule.delete', id, expectedVersion })) close()
  }
  return (
    <form onSubmit={(event) => void submit(event)}>
      <p>
        <strong>{schedule.title}</strong>
      </p>
      <p>{t('以后不再自动执行，执行记录会一并删除。已有的对话会保留。')}</p>
      <button type="submit" className="danger" disabled={actions.busy}>
        {t('确认删除')}
      </button>
    </form>
  )
}
