import { useId, useRef, useState, type ReactNode, type KeyboardEvent } from 'react'
import type { Run, Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { runLabel } from './task-status'
import { taskStatusText } from './task-display'
import { DeliveryReview, TaskDeliveryEvidence } from './delivery-review'
import { RunControls } from './run-controls'
import { TaskExecutionRail } from './task-execution-rail'
import { TaskRelations, RunInputs } from './task-relations'
import { RunHumanRequests } from './human-request-card'
import { RunHistory, RunFacts } from './run-snapshot'
import { taskRuns } from './task-run-history'
import { TaskConversation } from './task-conversation'
import { TaskRunComposer } from './task-run-composer'
import { TaskDetailPanel, TaskDetailTabs, useTaskDetailTabs } from './task-detail-tabs'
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
  const tabs = useTaskDetailTabs()
  const rail = useTaskRail()
  const runs = taskRuns(state, task.id)
  const run = runs.at(-1)
  return (
    <article className="task-detail" data-rail-open={rail.open} onKeyDown={rail.escape}>
      <div className="task-detail-main">
        <TaskDetailHead task={task} run={run} tabs={tabs} back={back} rail={rail} />
        <TaskDetailPanel tab="conversation" state={tabs}>
          <TaskConversationBody {...context} run={run} />
        </TaskDetailPanel>
        <TaskDetailPanel tab="delivery" state={tabs}>
          {tabs.selected === 'delivery' && (
            <TaskDeliveryEvidence task={task} run={run} state={state} actions={actions} />
          )}
        </TaskDetailPanel>
        <TaskDetailPanel tab="runs" state={tabs}>
          {run && <CurrentRun run={run} />}
          {run && <RunInputs run={run} state={state} />}
          <RunHistory task={task} runs={runs} state={state} actions={actions} />
        </TaskDetailPanel>
        <footer className="task-compose-dock" hidden={tabs.selected !== 'conversation'}>
          <TaskRunComposer task={task} state={state} actions={actions} />
        </footer>
      </div>
      <TaskExecutionRail
        task={task}
        state={state}
        selectTask={selectTask}
        id={rail.id}
        openDelivery={() => {
          rail.dismiss()
          tabs.select('delivery')
          requestAnimationFrame(() => document.getElementById(tabs.tabId('delivery'))?.focus())
        }}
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
  tabs,
  back,
  rail,
}: {
  task: Task
  run: Run | undefined
  tabs: ReturnType<typeof useTaskDetailTabs>
  back: ReactNode
  rail: ReturnType<typeof useTaskRail>
}) => {
  const { t } = useI18n()
  return (
    <div className="task-detail-head">
      <div className="task-detail-meta">
        <span className="code">{task.id.slice(0, 8)}</span>
        <span className="task-detail-stage" data-status={task.status} data-run-status={run?.status}>
          {t(taskStatusText(task, run))}
        </span>
        <div className="task-detail-tools">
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
      <h1>{task.title}</h1>
      <TaskDetailTabs state={tabs} />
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
          <DeliveryReview key={run.id} task={task} run={run} state={state} actions={actions} />
        )}
      </div>
    </>
  )
}

const CurrentRun = ({ run }: { run: Run }) => {
  const { t } = useI18n()
  return (
    <section className="current-run">
      <h3>
        {t('当前执行')} · {t('第')}
        {run.attempt}
        {t('次 ·')}
        {t(runLabel(run))}
      </h3>
      {run.failureCode && (
        <p role="alert">
          {t('失败原因：')}
          {run.failureCode}
        </p>
      )}
      <RunFacts run={run} />
    </section>
  )
}

const TaskGoals = ({ task }: { task: Task }) => {
  const { t } = useI18n()
  return (
    <section className="task-goals task-owner-message">
      <h3>{t('任务目标')}</h3>
      <p className="preserve-text">{task.goal}</p>
      <h3>{t('验收条件')}</h3>
      <p className="preserve-text">{task.acceptanceCriteria}</p>
    </section>
  )
}
