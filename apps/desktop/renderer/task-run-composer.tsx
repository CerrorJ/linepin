import { useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  taskSupplementLength,
  type Run,
  type Task,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { compactCommand, isCompacting } from './compaction'
import {
  acceptsSteer,
  canStop,
  composerCopy,
  composerInputId,
  composerMode,
  hasComposer,
  startLabel,
  startPlaceholder,
  steerPlaceholder,
  type ComposerMode,
} from './composer-mode'
import { SendButton, StopButton } from './composer-actions'
import { AttachButton, AttachmentList } from './attachment-field'
import { HandoffNotice, canSwitchCli } from './handoff-notice'
import { ContextPicker } from './context-picker'
import { EngineFields } from './engine-fields'
import { useI18n } from './preferences'
import { useCompactCommand } from './use-compact-command'
import { useRevision } from './use-revision'
import { NativeApprovals } from './native-approvals'
import { latestTaskRun } from './task-display'
import { useRunLaunch } from './use-run-launch'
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
  const run = latestTaskRun(state.runs, task.id)
  const launch = useRunLaunch(task, run)
  const startable = launch.startable && !launch.requested
  const [text, setText] = useState('')
  const content = { text, setText }
  const input = useTaskRunInput({ task, state, actions, mode, content, startable })
  const revision = useRevision(task, state, actions, content)
  const revising = mode === 'revise'
  const active = revising ? revision : input
  const compact = useCompactCommand({ task, state, actions, cli: input.cli })
  const command = compactCommand(text)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (command && input.switching) return event.preventDefault()
    if (command) return compact.submit(event, command, () => setText(''))
    if (revising && needsSupplement(input)) return revision.submitWithFiles(event, input.send)
    return active.submit(event)
  }
  return {
    mode,
    run,
    ...submission({ mode, run, command: Boolean(command), input }),
    canSend: command
      ? compact.available && !input.switching
      : active.canSave && !isCompacting(task),
    placeholder: inputPlaceholder({ mode, switching: input.switching, startable, run }),
    input,
    revising,
    content,
    blocked: !revising && input.full,
    submit,
    note: composerNote(input.switching, command, compact.note(command) || active.status),
    comments: revising ? revision.notes : input.notes,
    // 退回会记录验收决定，不能误按回车提交；整理上下文不影响验收。
    enterSubmits: !revising || Boolean(command),
  }
}

/** 不写内容也能直接发送时，按钮名称说明实际会开始、重试还是继续。 */
const submission = ({
  mode,
  run,
  command,
  input,
}: {
  mode: ComposerMode
  run: Run | undefined
  command: boolean
  input: ReturnType<typeof useTaskRunInput>
}) => {
  const canStart = mode !== 'revise' && !command && input.canStart
  return {
    canStart,
    submitLabel: canStart ? startLabel(run) : submitText(input.switching, command, mode),
  }
}

const inputPlaceholder = ({
  mode,
  switching,
  startable,
  run,
}: {
  mode: ComposerMode
  switching: boolean
  startable: boolean
  run: Run | undefined
}) => {
  if (switching) return '写下交接后要继续做的事'
  if (acceptsSteer(run)) return steerPlaceholder
  return startable ? startPlaceholder(run) : composerCopy[mode].placeholder
}

const composerNote = (
  switching: boolean,
  command: ReturnType<typeof compactCommand>,
  note: string,
) => (switching && command ? '正在切换 CLI，请先取消切换再整理上下文。' : note)
const submitText = (switching: boolean, compact: boolean, mode: keyof typeof composerCopy) =>
  switching ? '交接并继续' : compact ? '整理上下文' : composerCopy[mode].submit
const TaskRunInputForm = (props: ComposerContext) => {
  const { t } = useI18n()
  const { task, state, actions } = props
  const composer = useComposer(props)
  const { mode, input, revising, content, blocked, placeholder } = composer
  return (
    <form
      className="task-run-composer"
      aria-label={t('下次执行输入')}
      data-mode={mode}
      data-dragging={input.attachments.dragging}
      {...input.attachments.handlers}
      onSubmit={(event) => void composer.submit(event)}
    >
      <NativeApprovals task={task} state={state} actions={actions} />
      <HandoffNotice task={task} state={state} input={input} />
      <textarea
        id={composerInputId(task.id)}
        aria-label={t(placeholder)}
        placeholder={t(blocked ? '已达补充上限' : placeholder)}
        rows={1}
        maxLength={revising && !input.switching ? 20000 : taskSupplementLength}
        value={content.text}
        disabled={blocked || actions.busy}
        onChange={(event) => content.setText(event.target.value)}
        onKeyDown={composer.enterSubmits ? submitOnEnter(composer.canSend) : undefined}
      />
      <AttachmentList attachments={input.attachments} />
      <ComposerControls {...props} composer={composer} />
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

/** 空输入框里误按回车不启动执行，没有内容时只能点按钮。 */
const submitOnEnter = (allowed: boolean) => (event: KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  if (allowed) event.currentTarget.form?.requestSubmit()
}

const ComposerControls = ({
  task,
  state,
  actions,
  composer,
}: ComposerContext & { composer: ReturnType<typeof useComposer> }) => {
  const { input, content } = composer
  return (
    <div className="task-composer-fields">
      <AttachButton attachments={input.attachments} disabled={actions.busy} />
      <ContextPicker
        state={state}
        task={task}
        projectId={task.projectId}
        value={content.text}
        change={content.setText}
      />
      {input.cli && (
        <EngineFields
          state={state}
          cli={input.cli}
          choice={input.choice}
          fallback={input.fallback}
          change={input.setChoice}
          lockModel={composer.revising && !input.switching}
          {...(canSwitchCli(task, state) ? { changeCli: input.changeCli } : {})}
          disabled={actions.busy || isCompacting(task)}
        />
      )}
      <ComposerActions actions={actions} composer={composer} />
    </div>
  )
}

/** 平时只有发送；执行中换成停止，写了补充时两个都在，停止不必先清空输入。 */
const ComposerActions = ({
  actions,
  composer,
}: Pick<ComposerContext, 'actions'> & { composer: ReturnType<typeof useComposer> }) => {
  const { run, canSend, canStart } = composer
  const stoppable = canStop(run)
  return (
    <div className="composer-actions">
      {stoppable && <StopButton run={run} actions={actions} />}
      {(!stoppable || canSend) && (
        <SendButton
          label={composer.submitLabel}
          disabled={actions.busy || !(canSend || canStart)}
        />
      )}
    </div>
  )
}

const needsSupplement = (input: ReturnType<typeof useTaskRunInput>) =>
  input.attachments.items.length > 0 || input.changed
