import { useRef } from 'react'
import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import type { useTaskRunInput } from './use-task-run-input'
import { latestTaskRun } from './task-display'
import type { WorkspaceActions } from './use-workspace'
interface Props {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  input: ReturnType<typeof useTaskRunInput>
}
/** 明确区分立即插话和下次执行。丢失回执后复用同一条消息 ID。 */
export const SteerButton = ({ task, state, actions, input }: Props) => {
  const { t } = useI18n()
  const pending = useRef<{ id: string; text: string; runId: string }>(undefined)
  const run = latestTaskRun(state.runs, task.id)
  if (
    run?.status !== 'running' ||
    (run.roleSnapshot.cli === 'codex' && run.roleSnapshot.permission === 'read-only')
  )
    return null
  const text = input.text.trim()
  const disabled =
    actions.busy || input.full || input.changed || !text || hasFiles(input) || text.startsWith('/')
  const send = async () => {
    if (disabled) return
    if (pending.current?.text !== text || pending.current.runId !== run.id)
      pending.current = { id: crypto.randomUUID(), text, runId: run.id }
    const { id } = pending.current
    const receipt = await actions.execute({
      type: 'run.steer',
      runId: run.id,
      message: { id, text },
    })
    if (!receipt) return
    pending.current = undefined
    input.setText((current) => (current === input.text ? '' : current))
  }
  return (
    <button
      type="button"
      title={t('将文字送入当前会话，不能代替审批')}
      disabled={disabled}
      onClick={() => void send()}
    >
      {t('运行中补充')}
    </button>
  )
}

const hasFiles = (input: Props['input']) =>
  input.attachments.uploading || input.attachments.items.length > 0
