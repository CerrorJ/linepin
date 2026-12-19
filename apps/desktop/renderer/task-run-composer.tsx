import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  taskSupplementLimit,
  taskSupplementLength,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { modelRefKey, taskModelOptions } from './task-model-options'
import type { WorkspaceActions } from './use-workspace'
import { composerCopy, composerMode, type ComposerMode } from './composer-mode'
import { useRevision } from './use-revision'
import { composerInputId } from './change-card'
import { useLaunchRequests } from './launch-requests'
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
  const mode = composerMode(task, state)
  const input = useTaskRunInput(task, state, actions, mode)
  const revision = useRevision(task, state, actions)
  const active = mode === 'revise' ? revision : input
  const copy = composerCopy[mode]
  return (
    <form
      className="task-run-composer"
      aria-label={t('下次执行输入')}
      data-mode={mode}
      onSubmit={(event) => void active.submit(event)}
    >
      <div className="task-composer-fields">
        <ModelSelection input={input} busy={actions.busy || mode === 'revise'} />
        <textarea
          id={composerInputId(task.id)}
          aria-label={t(copy.placeholder)}
          placeholder={t(mode !== 'revise' && input.full ? '已达补充上限' : copy.placeholder)}
          rows={1}
          maxLength={mode === 'revise' ? 20000 : taskSupplementLength}
          value={active.text}
          disabled={(mode !== 'revise' && input.full) || actions.busy}
          onChange={(event) => active.setText(event.target.value)}
          onKeyDown={submitOnEnter}
        />
        <SubmitButton label={t(copy.submit)} disabled={actions.busy || !active.canSave} />
      </div>
      <p className="task-composer-note" role="status" hidden={!active.status}>
        {t(active.status)}
      </p>
    </form>
  )
}

const SubmitButton = ({ label, disabled }: { label: string; disabled: boolean }) => (
  <button type="submit" aria-label={label} title={label} disabled={disabled}>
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
)

const submitOnEnter = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  event.currentTarget.form?.requestSubmit()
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

const useTaskRunInput = (
  task: Task,
  state: WorkspaceSnapshot,
  actions: WorkspaceActions,
  mode: ComposerMode,
) => {
  const launches = useLaunchRequests()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const model = useModelChoice(task, state)
  const { models, modelChanged } = model
  const showSavedSupplement = useSavedSupplementVisibility(task)
  const pending = useRef<{ id: string; text: string } | undefined>(undefined)
  const full = (task.supplements?.length ?? 0) >= taskSupplementLimit
  const supplementText = full ? '' : text.trim()
  const canSave = Boolean(supplementText) || modelChanged
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSave || actions.busy) return
    if (supplementText && pending.current?.text !== supplementText)
      pending.current = { id: crypto.randomUUID(), text: supplementText }
    void actions
      .execute(
        runInputCommand(task, supplementText ? pending.current : undefined, models, modelChanged),
      )
      .then((receipt) => {
        if (!receipt) return setStatus('保存未确认，输入已保留')
        if (supplementText && pending.current) showSavedSupplement(pending.current.id)
        pending.current = undefined
        setText('')
        model.setChoice(undefined)
        afterSave()
      })
  }
  // 上次执行已结束时，发送即带着补充重新执行；否则只保存给下次。
  const afterSave = () => {
    if (mode !== 'retry') return setStatus('已保存给下次执行')
    setStatus('')
    launches.request(task.id)
  }
  const { choice, setChoice } = model
  return { ...models, choice, setChoice, text, setText, full, status, submit, canSave }
}

/** 未保存的模型选择；与已持久化的任务模型比较判断是否需要提交。 */
const useModelChoice = (task: Task, state: WorkspaceSnapshot) => {
  const [draft, setChoice] = useState<string>()
  const persisted = task.runModelProfileRef ? modelRefKey(task.runModelProfileRef) : ''
  const choice = draft ?? persisted
  const models = taskModelOptions(state, task, choice)
  const modelChanged = choice !== persisted && (!choice || !!models.selected)
  return { choice, setChoice, models, modelChanged }
}

/** 只提交有变化的部分：补充与模型切换各自可选，版本号保护并发修改。 */
const runInputCommand = (
  task: Task,
  supplement: { id: string; text: string } | undefined,
  models: ReturnType<typeof taskModelOptions>,
  modelChanged: boolean,
) => {
  const profile = models.selected
  const taskModel = profile ? { id: profile.id, version: profile.version } : null
  return {
    type: 'task.updateRunInput' as const,
    taskId: task.id,
    expectedVersion: task.version,
    ...(supplement ? { supplement } : {}),
    ...(modelChanged ? { modelProfileRef: taskModel } : {}),
  }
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
