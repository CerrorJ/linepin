import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  taskSupplementLimit,
  taskSupplementLength,
  type Task,
  type WorkspaceSnapshot,
} from '@weftpilot/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { modelRefKey, taskModelOptions } from './task-model-options'
import type { WorkspaceActions } from './use-workspace'
import './task-run-composer.css'

export const TaskRunComposer = (props: {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { task } = props
  if (task.status === 'done' || task.purpose === 'role_trial' || task.purpose === 'team_parent')
    return null
  return <TaskRunInputForm {...props} />
}

const TaskRunInputForm = ({
  task,
  state,
  actions,
}: {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const input = useTaskRunInput(task, state, actions)
  return (
    <form className="task-run-composer" aria-label={t('下次执行输入')} onSubmit={input.submit}>
      <div className="task-composer-fields">
        <ModelSelection input={input} busy={actions.busy} />
        <textarea
          aria-label={t('补充给下次执行')}
          placeholder={t(input.full ? '已达补充上限' : '补充给下次执行')}
          rows={1}
          maxLength={taskSupplementLength}
          value={input.text}
          disabled={input.full || actions.busy}
          onChange={(event) => input.setText(event.target.value)}
        />
        <button
          type="submit"
          aria-label={t('保存给下次')}
          title={t('保存给下次')}
          disabled={actions.busy || !input.canSave}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
            <path
              d="M8 13V3m-4 4 4-4 4 4"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <p className="task-composer-note" role="status" hidden={!input.status}>
        {t(input.status)}
      </p>
    </form>
  )
}

const ModelSelection = ({
  input,
  busy,
}: {
  input: ReturnType<typeof useTaskRunInput>
  busy: boolean
}) => {
  const { t } = useI18n()
  return (
    <select
      aria-label={t('下次执行模型')}
      aria-description={t('所选模型用于该任务后续执行，直到切回跟随角色或改选。')}
      title={input.selected?.name || input.role?.model || t('跟随角色')}
      value={input.choice}
      onChange={(event) => input.setChoice(event.target.value)}
      disabled={busy || !input.role}
    >
      <option value="">
        {t('跟随角色')} · {input.role?.model || t('CLI 默认模型')}
      </option>
      {input.choice && !input.selected && (
        <option value={input.choice}>{t('原模型配置不可用')}</option>
      )}
      {input.options.map((model) => (
        <option value={modelRefKey(model)} key={modelRefKey(model)}>
          {model.name} · {model.model || t('CLI 默认模型')} · v{model.version}
          {model.baseUrl ? ` · ${model.baseUrl}` : ''}
        </option>
      ))}
    </select>
  )
}

const useTaskRunInput = (task: Task, state: WorkspaceSnapshot, actions: WorkspaceActions) => {
  const [text, setText] = useState('')
  const [draftChoice, setDraftChoice] = useState<string>()
  const [status, setStatus] = useState('')
  const showSavedSupplement = useSavedSupplementVisibility(task)
  const pending = useRef<{ id: string; text: string } | undefined>(undefined)
  const persisted = task.runModelProfileRef ? modelRefKey(task.runModelProfileRef) : ''
  const choice = draftChoice ?? persisted
  const models = taskModelOptions(state, task, choice)
  const full = (task.supplements?.length ?? 0) >= taskSupplementLimit
  const modelChanged = choice !== persisted && (!choice || !!models.selected)
  const supplementText = full ? '' : text.trim()
  const canSave = Boolean(supplementText) || modelChanged
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSave || actions.busy) return
    if (supplementText && pending.current?.text !== supplementText)
      pending.current = { id: crypto.randomUUID(), text: supplementText }
    const profile = models.selected
    const taskModel = profile ? { id: profile.id, version: profile.version } : null
    void actions
      .execute({
        type: 'task.updateRunInput',
        taskId: task.id,
        expectedVersion: task.version,
        ...(supplementText ? { supplement: pending.current } : {}),
        ...(modelChanged ? { modelProfileRef: taskModel } : {}),
      })
      .then((receipt) => {
        if (!receipt) {
          setStatus('保存未确认，输入已保留')
          return
        }
        if (supplementText && pending.current) showSavedSupplement(pending.current.id)
        pending.current = undefined
        setText('')
        setDraftChoice(undefined)
        setStatus('已保存给下次执行')
      })
  }
  const draft = { choice, setChoice: setDraftChoice, text, setText }
  return { ...models, ...draft, full, status, submit, canSave }
}

const useSavedSupplementVisibility = (task: Task) => {
  const [savedId, setSavedId] = useState('')
  const persisted = task.supplements?.some((note) => note.id === savedId)
  useEffect(() => {
    if (persisted) {
      document.getElementById(`task-supplement-${savedId}`)?.scrollIntoView({ block: 'nearest' })
    }
  }, [persisted, savedId])
  return setSavedId
}
