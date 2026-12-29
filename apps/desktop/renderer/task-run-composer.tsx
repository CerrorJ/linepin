import type { FormEvent, KeyboardEvent } from 'react'
import {
  taskSupplementLength,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { compactCommand, isCompacting } from './compaction'
import { composerCopy, composerInputId, composerMode, hasComposer } from './composer-mode'
import { AttachButton, AttachmentList } from './attachment-field'
import { EngineFields } from './engine-fields'
import { useI18n } from './preferences'
import { useCompactCommand } from './use-compact-command'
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

/** 同一个输入框的三种用途：发消息、要求修改和整理上下文；由任务阶段与输入内容决定。 */
const useComposer = ({ task, state, actions }: ComposerContext) => {
  const mode = composerMode(task, state)
  const input = useTaskRunInput({ task, state, actions, mode })
  const revision = useRevision(task, state, actions)
  const revising = mode === 'revise'
  const active = revising ? revision : input
  const compact = useCompactCommand({ task, state, actions, cli: input.cli })
  const command = compactCommand(active.text)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (command) return compact.submit(event, command, () => active.setText(''))
    if (revising && input.attachments.items.length)
      return revision.submitWithFiles(event, input.send)
    return active.submit(event)
  }
  return {
    mode,
    input,
    revising,
    active,
    blocked: !revising && input.full,
    submit,
    submitLabel: command ? '整理上下文' : composerCopy[mode].submit,
    canSubmit: command ? compact.available : active.canSave && !isCompacting(task),
    note: compact.note(command) || active.status,
    comments: revising ? revision.notes : 0,
    // 退回会记录验收决定，不能误按回车提交；整理上下文不影响验收。
    enterSubmits: !revising || Boolean(command),
  }
}

const TaskRunInputForm = (props: ComposerContext) => {
  const { t } = useI18n()
  const { task, state, actions } = props
  const composer = useComposer(props)
  const { mode, input, revising, active, blocked } = composer
  const { placeholder } = composerCopy[mode]
  return (
    <form
      className="task-run-composer"
      aria-label={t('下次执行输入')}
      data-mode={mode}
      data-dragging={input.attachments.dragging}
      {...input.attachments.handlers}
      onSubmit={(event) => void composer.submit(event)}
    >
      <textarea
        id={composerInputId(task.id)}
        aria-label={t(placeholder)}
        placeholder={t(blocked ? '已达补充上限' : placeholder)}
        rows={1}
        maxLength={revising ? 20000 : taskSupplementLength}
        value={active.text}
        disabled={blocked || actions.busy}
        onChange={(event) => active.setText(event.target.value)}
        onKeyDown={composer.enterSubmits ? submitOnEnter : undefined}
      />
      <AttachmentList attachments={input.attachments} />
      <div className="task-composer-fields">
        <AttachButton attachments={input.attachments} disabled={actions.busy} />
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
        <SubmitButton
          label={t(composer.submitLabel)}
          disabled={actions.busy || !composer.canSubmit}
        />
      </div>
      <CommentCount count={composer.comments} />
      <ComposerNote text={composer.note} />
    </form>
  )
}

const CommentCount = ({ count }: { count: number }) => {
  const { t } = useI18n()
  if (!count) return null
  return (
    <p className="task-composer-note">{t('会一并提交 N 条行评论').replace('N', String(count))}</p>
  )
}

const ComposerNote = ({ text }: { text: string }) => {
  const { t } = useI18n()
  return (
    <p className="task-composer-note" role="status" hidden={!text}>
      {t(text)}
    </p>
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
