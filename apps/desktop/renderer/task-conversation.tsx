import type {
  Run,
  Task,
  TaskSupplement,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { TaskRunPreview, TeamRunPreviews } from './task-run-preview'
import { CliIdentity } from './cli-identity'
import { useI18n } from './preferences'
import { runDelivery } from './task-run-history'

export const TaskConversation = ({
  task,
  run,
  state,
}: {
  task: Task
  run: Run | undefined
  state: WorkspaceSnapshot
}) => {
  const notes = task.supplements ?? []
  const captured = new Set(run?.supplementSnapshot?.map((note) => note.id))
  const delivery = run ? runDelivery(state, run.id) : undefined
  const label = task.status === 'done' ? '已保存' : '供后续执行'
  if (!run || !delivery?.answer)
    return (
      <>
        <SupplementMessages notes={notes} captured={captured} label={label} />
        {run ? (
          <>
            <ActiveRunPreview run={run} />
            <RunFailure run={run} />
          </>
        ) : (
          <TeamRunPreviews taskId={task.id} state={state} />
        )}
      </>
    )
  const before = notes.filter((note) => note.createdAt <= delivery.createdAt)
  const after = notes.filter((note) => note.createdAt > delivery.createdAt)
  return (
    <>
      <SupplementMessages notes={before} captured={captured} label={label} />
      <section className="task-agent-message">
        <AgentHeading run={run} />
        <p className="preserve-text">{delivery.answer}</p>
      </section>
      <SupplementMessages notes={after} captured={captured} label={label} />
    </>
  )
}

/** 内置执行者的名称就是 CLI 名称，只显示一次。 */
const AgentHeading = ({ run }: { run: Run }) => (
  <h3>
    {!run.roleSnapshot.builtin && <>{run.roleSnapshot.name} · </>}
    <CliIdentity cli={run.roleSnapshot.cli} />
  </h3>
)

/** 执行失败且没有交付时，在对话里直接说明原因；完整记录在任务现场的执行快照中。 */
const RunFailure = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  if (run.status !== 'failed') return null
  return (
    <section className="task-agent-message task-run-failure">
      <AgentHeading run={run} />
      <p role="alert">
        {t('执行失败')}
        {run.failureCode && ` · ${t(run.failureCode)}`}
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
      key={note.id}
      id={`task-supplement-${note.id}`}
    >
      <h3>
        {t('我补充的要求')}
        {!captured.has(note.id) && <small>{t(label)}</small>}
      </h3>
      <p className="preserve-text">{note.text}</p>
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
