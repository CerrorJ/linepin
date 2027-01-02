import { SentAttachments } from './attachment-field'
import { ConversationMenu } from './conversation-menu'
import { ConversationTopic } from './conversation-topic'
import type { ReactNode } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { Icon } from './icon'
import type { RunFocus } from './navigation'
import { TaskStatusBadge } from './task-status-badge'
import { useTaskRail } from './use-task-rail'
import { ChangeCard } from './change-card'
import { RunControls } from './run-controls'
import { TaskExecutionRail } from './task-execution-rail'
import { TaskRelations } from './task-relations'
import { HumanRequestCard, RunHumanRequests } from './human-request-card'
import { taskRuns } from './task-run-history'
import { TaskConversation } from './task-conversation'
import { ReviewBar } from './review-bar'
import { useConversationScroll } from './use-conversation-scroll'
import { TaskRunComposer } from './task-run-composer'
import { TeamCollaboration } from './team-collaboration'
import { isAutonomousTeam, teamSteps } from './team-progress'
import './task-review.css'
import './task-workspace-detail.css'

interface TaskContext {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  selectTask: (id: string) => void
  openSchedules: () => void
}

export const TaskDetail = (
  context: TaskContext & { back: ReactNode; focus: RunFocus | undefined },
) => {
  const { task, state, actions, selectTask, back } = context
  const { t } = useI18n()
  const rail = useTaskRail()
  const run = taskRuns(state, task.id).at(-1)
  const scroll = useConversationScroll(task.id, conversationAnchor(task, run, state), context.focus)
  return (
    <article className="task-detail" data-rail-open={rail.open} onKeyDown={rail.escape}>
      <div className="task-detail-main">
        <TaskDetailHead task={task} run={run} back={back} rail={rail}>
          <ConversationMenu
            task={task}
            run={run}
            state={state}
            actions={actions}
            openTask={selectTask}
          />
        </TaskDetailHead>
        {/* 对话即任务现场：执行记录与交付详情收进右侧面板，不再分页签。 */}
        <section className="task-detail-content" aria-label={t('对话')} ref={scroll}>
          <div className="conversation-thread">
            <TaskConversationBody {...context} run={run} />
          </div>
        </section>
        <footer className="task-compose-dock">
          <ReviewBar task={task} run={run} state={state} actions={actions} />
          <TeamCollaboration
            task={task}
            state={state}
            openTask={selectTask}
            railOpen={rail.open}
            openRail={rail.toggle}
          />
          <TaskRunComposer key={task.id} task={task} state={state} actions={actions} />
        </footer>
      </div>
      <TaskExecutionRail
        task={task}
        state={state}
        selectTask={selectTask}
        actions={actions}
        id={rail.id}
      />
    </article>
  )
}

/** 需要用户处理的那一条；变化时重新定位，其余情况只在切换对话时定位。 */
const conversationAnchor = (task: Task, run: Run | undefined, state: WorkspaceSnapshot) => {
  const runs = [run, ...teamSteps(state, task.id).map((step) => step.run)]
  const request = state.humanRequests.find(
    (item) => item.status === 'pending' && runs.some((entry) => entry?.id === item.runId),
  )
  if (request) return request.id
  return task.status === 'in_review' ? `review:${run?.id ?? ''}` : ''
}

const TaskDetailHead = ({
  task,
  run,
  back,
  rail,
  children,
}: {
  task: Task
  run: Run | undefined
  back: ReactNode
  rail: ReturnType<typeof useTaskRail>
  children: ReactNode
}) => {
  const { t } = useI18n()
  return (
    <div className="task-detail-head">
      {/* 标题与状态同一行，像桌面端会话标题栏，不再单独占一大块。 */}
      <div className="task-detail-meta">
        <h1>{task.title}</h1>
        <TaskStatusBadge task={task} run={run} />
        <div className="task-detail-tools">
          <ConversationTopic key={task.id} task={task} />
          {children}
          <button
            type="button"
            className="icon-button task-rail-shortcut"
            data-shortcut="rail"
            ref={rail.button}
            aria-expanded={rail.open}
            aria-controls={rail.id}
            aria-label={t('任务现场')}
            title={t('任务现场')}
            onClick={rail.toggle}
          >
            <Icon name="panel" />
          </button>
          {back}
        </div>
      </div>
    </div>
  )
}

const TaskConversationBody = ({
  task,
  run,
  state,
  actions,
  selectTask,
  openSchedules,
}: TaskContext & { run: Run | undefined }) => {
  const project = state.projects.find((item) => item.id === task.projectId)
  return (
    <>
      <TaskGoals task={task} />
      <TaskConversation task={task} state={state} openSchedules={openSchedules} />
      <TaskRelations task={task} state={state} selectTask={selectTask} />
      {run && <RunHumanRequests key={run.id} runId={run.id} actions={actions} />}
      <MemberRequests task={task} state={state} actions={actions} selectTask={selectTask} />
      <div className="task-run-actions">
        <RunControls task={task} run={run} actions={actions} project={project} />
        {run && <ChangeCard key={run.id} task={task} run={run} state={state} actions={actions} />}
      </div>
    </>
  )
}

/** 成员的提问和审批直接在团队对话里处理，不必先找到是哪个子任务。 */
const MemberRequests = ({
  task,
  state,
  actions,
  selectTask,
}: Omit<TaskContext, 'openSchedules'>) => {
  if (!isAutonomousTeam(task)) return null
  const runs = new Set(teamSteps(state, task.id).map((step) => step.run?.id))
  return state.humanRequests
    .filter((request) => request.status === 'pending' && runs.has(request.runId))
    .map((request) => (
      <HumanRequestCard
        key={`${request.id}:${request.version}`}
        request={request}
        actions={actions}
        openTask={selectTask}
      />
    ))
}

const TaskGoals = ({ task }: { task: Task }) => {
  const { t } = useI18n()
  return (
    <section className="task-goals task-owner-message" aria-label={t('任务目标')}>
      <p className="preserve-text">{task.goal}</p>
      <SentAttachments items={task.attachments} />
      {task.historySession && (
        <small className="task-message-meta">
          {t('接着历史会话')} · {task.historySession.title}
        </small>
      )}
      {/* 未单独填写验收条件时内核沿用目标原文，此时不重复显示。 */}
      {task.acceptanceCriteria.trim() !== task.goal.trim() && (
        <>
          <h3>{t('验收条件')}</h3>
          <p className="preserve-text">{task.acceptanceCriteria}</p>
        </>
      )}
    </section>
  )
}
