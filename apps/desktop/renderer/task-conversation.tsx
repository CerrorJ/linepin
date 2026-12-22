import type {
  Run,
  Task,
  TaskSupplement,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { TaskRunPreview, TeamRunPreviews } from './task-run-preview'
import { AgentHeading } from './agent-heading'
import { Icon } from './icon'
import { Markdown } from './markdown'
import { useI18n } from './preferences'
import { runDelivery } from './task-run-history'
import { runFailureText } from './run-failure-text'

interface ConversationContext {
  task: Task
  run: Run | undefined
  state: WorkspaceSnapshot
}

export const TaskConversation = ({ task, run, state }: ConversationContext) => {
  const notes = task.supplements ?? []
  const captured = new Set(run?.supplementSnapshot?.map((note) => note.id))
  const delivery = run ? runDelivery(state, run.id) : undefined
  const label = task.status === 'done' ? '已保存' : '供后续执行'
  if (!run || !delivery?.answer)
    return (
      <>
        <SupplementMessages notes={notes} captured={captured} label={label} />
        <PendingReply task={task} run={run} state={state} />
      </>
    )
  const before = notes.filter((note) => note.createdAt <= delivery.createdAt)
  const after = notes.filter((note) => note.createdAt > delivery.createdAt)
  return (
    <>
      <SupplementMessages notes={before} captured={captured} label={label} />
      <section
        className="task-agent-message"
        data-conversation-focus={task.status === 'in_review' ? '' : undefined}
      >
        <AgentHeading run={run} />
        <Markdown text={delivery.answer} />
      </section>
      <SupplementMessages notes={after} captured={captured} label={label} />
    </>
  )
}

/** 还没有交付：显示正在进行的执行、失败原因，或团队成员各自的进展。 */
const PendingReply = ({ task, run, state }: ConversationContext) =>
  run ? (
    <>
      <ActiveRunPreview run={run} />
      <RunFailure run={run} />
    </>
  ) : (
    <TeamRunPreviews taskId={task.id} state={state} />
  )

/** 执行失败或被中断且没有交付时，在对话里用一句话说明原因；失败码和日志在任务现场的执行快照中。 */
const RunFailure = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  if (run.status !== 'failed' && run.status !== 'interrupted') return null
  return (
    <section className="task-agent-message task-run-failure">
      <AgentHeading run={run} />
      <p role="alert">
        <Icon name="alert" />
        <span>
          {t(runFailureText(run.failureCode))}{' '}
          <span className="task-run-failure-hint">{t('可在任务现场查看执行日志。')}</span>
        </span>
      </p>
    </section>
  )
}

const ActiveRunPreview = ({ run }: { run: Run }) =>
  run.status === 'running' && run.processState === 'active' ? (
    <TaskRunPreview key={run.id} run={run} />
  ) : null

const SupplementMessages = ({
  notes,
  captured,
  label,
}: {
  notes: TaskSupplement[]
  captured: Set<string>
  label: string
}) => {
  const { t } = useI18n()
  return notes.map((note) => (
    <section
      className="task-owner-message task-supplement-message"
      aria-label={t('我补充的要求')}
      key={note.id}
      id={`task-supplement-${note.id}`}
    >
      <p className="preserve-text">{note.text}</p>
      {!captured.has(note.id) && <small className="task-message-meta">{t(label)}</small>}
    </section>
  ))
}

export const SupplementSnapshot = ({ notes }: { notes: TaskSupplement[] | undefined }) => {
  const { t } = useI18n()
  if (!notes?.length) return null
  return (
    <section>
      <h4>{t('本次执行的补充要求')}</h4>
      <ol>
        {notes.map((note) => (
          <li className="preserve-text" key={note.id}>
            {note.text}
          </li>
        ))}
      </ol>
    </section>
  )
}
