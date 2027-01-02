import type {
  Run,
  Task,
  TaskSupplement,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { SentAttachments } from './attachment-field'
import { AgentHeading } from './agent-heading'
import { compactionText } from './compaction'
import { ConversationSchedules } from './conversation-schedules'
import { conversationTurns, type ConversationTurn } from './conversation-turns'
import { Icon } from './icon'
import { Markdown } from './markdown'
import { useI18n } from './preferences'
import { runFailureText } from './run-failure-text'
import { usageDetail, usageText } from './run-usage-text'
import { schedulesFromRun } from './schedule-origin'
import { dateTimeText } from './schedule-timing'
import { TaskRunPreview, TeamRunPreviews } from './task-run-preview'
import { isFixedPlanTeam } from './team-progress'

interface ConversationContext {
  task: Task
  state: WorkspaceSnapshot
  openSchedules: () => void
}

/** 一次对话的全部往来：每次执行依次显示新增消息、退回理由和回复，最后是尚未带上的消息。 */
export const TaskConversation = ({ task, state, openSchedules }: ConversationContext) => {
  const { turns, pending } = conversationTurns(state, task)
  return (
    <>
      {turns.map((turn, index) => (
        <Turn
          key={turn.run.id}
          turn={turn}
          task={task}
          state={state}
          openSchedules={openSchedules}
          previous={turns[index - 1]?.run}
          latest={index === turns.length - 1}
        />
      ))}
      {/* 升级前的固定分工没有负责人自己的执行，进展来自各子任务。 */}
      {isFixedPlanTeam(task) && <TeamRunPreviews taskId={task.id} state={state} />}
      <QueueStatus count={pending.filter(waitsForNextRun).length} task={task} />
      <OwnerMessages notes={pending} label={task.status === 'done' ? '已保存' : '供后续执行'} />
    </>
  )
}

const Turn = ({
  turn,
  task,
  state,
  openSchedules,
  latest,
  previous,
}: ConversationContext & {
  previous: Run | undefined
  turn: ConversationTurn
  latest: boolean
}) => {
  const { t, language } = useI18n()
  const { run, delivery } = turn
  return (
    <>
      <HandoffDivider previous={previous} run={run} />
      {run.scheduledFor && (
        <p className="task-turn-schedule">
          {t('定时执行')} · {dateTimeText(run.scheduledFor, language)}
        </p>
      )}
      {turn.feedback && (
        <section className="task-owner-message" aria-label={t('要求修改')}>
          <p className="preserve-text">{turn.feedback}</p>
          <small className="task-message-meta">{t('要求修改')}</small>
        </section>
      )}
      <OwnerMessages notes={turn.notes} />
      {delivery?.answer ? (
        <section
          className="task-agent-message"
          data-conversation-focus={latest && task.status === 'in_review' ? '' : undefined}
        >
          <AgentHeading run={run} />
          <Markdown text={delivery.answer} />
        </section>
      ) : (
        <Unanswered run={run} task={task} state={state} latest={latest} />
      )}
      {/* 失败时可能已有部分回复，原因仍要说明，不能让人误以为已经完成。 */}
      <RunFailure run={run} latest={latest} />
      <RunUsage run={run} />
      <ConversationSchedules schedules={schedulesFromRun(state, task, run)} open={openSchedules} />
      {task.compaction?.runId === run.id && <CompactionNote task={task} />}
    </>
  )
}

/** 还没有回复：显示正在进行的执行；团队等待成员时显示成员各自的进展。 */
const Unanswered = ({
  run,
  task,
  state,
  latest,
}: Omit<ConversationContext, 'openSchedules'> & { run: Run; latest: boolean }) => {
  const { t } = useI18n()
  if (latest && run.status === 'waiting_team')
    return <TeamRunPreviews taskId={task.id} state={state} />
  if (latest && run.status === 'running' && run.processState === 'active')
    return <TaskRunPreview key={run.id} run={run} />
  if (run.status !== 'stopped' && run.status !== 'cancelled') return null
  return <p className="task-turn-note">{t(run.status === 'stopped' ? '已停止' : '已取消')}</p>
}

/** 这一轮花了多少、会话还剩多少余地；CLI 没有回报时不显示。 */
const RunUsage = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  const text = usageText(run, t)
  return text ? (
    <p className="task-turn-note task-run-usage" title={usageDetail(run.usage, t)}>
      {text}
    </p>
  ) : null
}

const CompactionNote = ({ task }: { task: Task }) => {
  const { t } = useI18n()
  const text = compactionText(task)
  return text ? (
    <p className="task-turn-note" role="status">
      {t(text)}
    </p>
  ) : null
}

/** 执行失败或被中断时用一句话说明原因；失败码和日志在任务现场的执行快照中。 */
const RunFailure = ({ run, latest }: { run: Run; latest: boolean }) => {
  const { t } = useI18n()
  if (run.status !== 'failed' && run.status !== 'interrupted') return null
  return (
    <section className="task-agent-message task-run-failure">
      <AgentHeading run={run} />
      <p role={latest ? 'alert' : undefined}>
        <Icon name="alert" />
        <span>
          {t(runFailureText(run.failureCode))}{' '}
          {latest && (
            <span className="task-run-failure-hint">{t('可在任务现场查看执行日志。')}</span>
          )}
        </span>
      </p>
    </section>
  )
}

const deliveryLabels = {
  pending: '等待送入',
  sending: '正在送入',
  delivered: '已写入 CLI 会话',
  deferred: '未送达，留给下次执行',
  uncertain: '送达状态待确认',
}

const OwnerMessages = ({ notes, label }: { notes: TaskSupplement[]; label?: string }) => {
  const { t } = useI18n()
  return notes.map((note) => (
    <section
      className="task-owner-message task-supplement-message"
      aria-label={t('我补充的要求')}
      key={note.id}
      id={`task-supplement-${note.id}`}
    >
      <p className="preserve-text">{note.text}</p>
      <SentAttachments items={note.attachments} />
      {note.delivery && (label || note.delivery.state === 'delivered') ? (
        <small className="task-message-meta">{t(deliveryLabels[note.delivery.state])}</small>
      ) : (
        label && <small className="task-message-meta">{t(label)}</small>
      )}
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

const HandoffDivider = ({ previous, run }: { previous: Run | undefined; run: Run }) => {
  const { t } = useI18n()
  if (!previous || previous.roleSnapshot.cli === run.roleSnapshot.cli) return null
  return (
    <p className="handoff-divider" data-run-start={run.id}>
      {cliDisplayName[previous.roleSnapshot.cli]} → {cliDisplayName[run.roleSnapshot.cli]} ·{' '}
      {t('原对话交接')}
    </p>
  )
}

/** 正在送入当前会话的插话还没有结论，不算排到下一轮。 */
const waitsForNextRun = ({ delivery }: TaskSupplement) =>
  delivery?.state !== 'pending' && delivery?.state !== 'sending'

const QueueStatus = ({ count, task }: { count: number; task: Task }) => {
  const { t } = useI18n()
  if (!count) return null
  return (
    <p className="muted">
      {t('待处理补充 · N').replace('N', String(count))}{' '}
      {!task.collaboration && task.status === 'in_progress' && t('本轮结束后点发送继续。')}
    </p>
  )
}
