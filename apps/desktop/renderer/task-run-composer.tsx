import type { KeyboardEvent } from 'react'
import {
  taskSupplementLength,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { composerCopy, composerInputId, composerMode, hasComposer } from './composer-mode'
import { EngineFields } from './engine-fields'
import { useI18n } from './preferences'
import { useRevision } from './use-revision'
import { useTaskRunInput } from './use-task-run-input'
import type { WorkspaceActions } from './use-workspace'
import './task-run-composer.css'

interface ComposerContext {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}

export const TaskRunComposer = (props: ComposerContext) =>
  hasComposer(props.task) ? <TaskRunInputForm {...props} /> : null

const TaskRunInputForm = ({ task, state, actions }: ComposerContext) => {
  const { t } = useI18n()
  const mode = composerMode(task, state)
  const input = useTaskRunInput({ task, state, actions, mode })
  const revision = useRevision(task, state, actions)
  const revising = mode === 'revise'
  const active = revising ? revision : input
  const blocked = !revising && input.full
  const copy = composerCopy[mode]
  return (
    <form
      className="task-run-composer"
      aria-label={t('下次执行输入')}
      data-mode={mode}
      onSubmit={(event) => void active.submit(event)}
    >
      <textarea
        id={composerInputId(task.id)}
        aria-label={t(copy.placeholder)}
        placeholder={t(blocked ? '已达补充上限' : copy.placeholder)}
        rows={1}
        maxLength={revising ? 20000 : taskSupplementLength}
        value={active.text}
        disabled={blocked || actions.busy}
        onChange={(event) => active.setText(event.target.value)}
        // 退回会记录验收决定，不能误按回车提交。
        onKeyDown={revising ? undefined : submitOnEnter}
      />
      <div className="task-composer-fields">
        {input.cli && (
          <EngineFields
            state={state}
            cli={input.cli}
            choice={input.choice}
            fallback={input.fallback}
            change={input.setChoice}
            disabled={actions.busy || revising}
          />
        )}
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
    {label}
  </button>
)

const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  event.currentTarget.form?.requestSubmit()
}
