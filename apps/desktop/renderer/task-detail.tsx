import { ConversationTopic } from './conversation-topic'
import { useId, useRef, useState, type ReactNode, type KeyboardEvent } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { taskStatusText } from './task-display'
import { ChangeCard } from './change-card'
import { RunControls } from './run-controls'
import { TaskExecutionRail } from './task-execution-rail'
import { TaskRelations } from './task-relations'
import { RunHumanRequests } from './human-request-card'
import { taskRuns } from './task-run-history'
import { TaskConversation } from './task-conversation'
import { TaskRunComposer } from './task-run-composer'
import './task-review.css'
import './task-workspace-detail.css'

interface TaskContext {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  selectTask: (id: string) => void
}

export const TaskDetail = (context: TaskContext & { back: ReactNode }) => {
  const { task, state, actions, selectTask, back } = context
  const { t } = useI18n()
  const rail = useTaskRail()
  const run = taskRuns(state, task.id).at(-1)
  return (
    <article className="task-detail" data-rail-open={rail.open} onKeyDown={rail.escape}>
      <div className="task-detail-main">
        <TaskDetailHead task={task} run={run} back={back} rail={rail} />
        {/* 对话即任务现场：执行记录与交付详情收进右侧面板，不再分页签。 */}
        <section className="task-detail-content" aria-label={t('对话')}>
          <TaskConversationBody {...context} run={run} />
        </section>
        <footer className="task-compose-dock">
          <TaskRunComposer task={task} state={state} actions={actions} />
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

const useTaskRail = () => {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const dismiss = () => setOpen(false)
  return {
    id,
    button,
    open,
    dismiss,
    toggle: () => setOpen((value) => !value),
    escape: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== 'Escape' || !open || !button.current?.getClientRects().length) return
      event.stopPropagation()
      event.preventDefault()
      dismiss()
      button.current.focus()
    },
  }
}

const TaskDetailHead = ({
  task,
  run,
  back,
  rail,
}: {
  task: Task
  run: Run | undefined
  back: ReactNode
  rail: ReturnType<typeof useTaskRail>
}) => {
  const { t } = useI18n()
  return (
    <div className="task-detail-head">
      {/* 标题与状态同一行，像桌面端会话标题栏，不再单独占一大块。 */}
      <div className="task-detail-meta">
        <h1>{task.title}</h1>
        <span className="task-detail-stage" data-status={task.status} data-run-status={run?.status}>
          {t(taskStatusText(task, run))}
        </span>
        <div className="task-detail-tools">
          <ConversationTopic key={task.id} task={task} />
          <button
            type="button"
            className="task-rail-shortcut"
            ref={rail.button}
            aria-expanded={rail.open}
            aria-controls={rail.id}
            onClick={rail.toggle}
          >
            {t('任务现场')}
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
}: TaskContext & { run: Run | undefined }) => {
  const project = state.projects.find((item) => item.id === task.projectId)
  return (
    <>
      <TaskGoals task={task} />
      <TaskConversation task={task} run={run} state={state} />
      <TaskRelations task={task} state={state} selectTask={selectTask} />
      {run && <RunHumanRequests key={run.id} runId={run.id} actions={actions} />}
      <div className="task-run-actions">
        <RunControls task={task} run={run} actions={actions} project={project} />
        {run && (
          <ChangeCard
            openTask={selectTask}
            key={run.id}
            task={task}
            run={run}
            state={state}
            actions={actions}
          />
        )}
      </div>
    </>
  )
}

const TaskGoals = ({ task }: { task: Task }) => {
  const { t } = useI18n()
  return (
    <section className="task-goals task-owner-message" aria-label={t('任务目标')}>
      <p className="preserve-text">{task.goal}</p>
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
