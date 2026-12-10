import type { Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { useI18n } from './preferences'
import { CreationMark } from './creation-mark'
import { taskLabels } from './task-status'
import { NavigationIcon } from './navigation-icon'
import type { WorkspaceActions } from './use-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

type Routing = ReturnType<typeof useWorkspaceNavigation>

export const SidebarWorkflow = ({
  actions,
  routing,
  openTasks,
}: {
  actions: WorkspaceActions
  routing: Routing
  openTasks: () => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  const projectId =
    routing.page === 'tasks' ? routing.taskContext.projectId : routing.projectEntry.projectId
  const pending = state ? taskGroups(state).pending.length : 0
  const changingPage = routing.creationProject !== null || routing.settingsOpen
  return (
    <div className="sidebar-workflow">
      <button
        type="button"
        className="primary sidebar-launch"
        aria-label={t('发起任务')}
        aria-current={
          routing.creationProject !== null && !routing.settingsOpen ? 'page' : undefined
        }
        disabled={!state}
        onClick={() => routing.openTaskCreate(projectId)}
      >
        <CreationMark />
        <span className="create-trigger-label">{t('发起任务')}</span>
      </button>
      <TasksLink
        open={openTasks}
        current={routing.page === 'tasks' && !changingPage}
        pending={pending}
      />
      {state && (
        <ProjectTasks
          state={state}
          activeTask={changingPage ? '' : routing.taskContext.taskId}
          openTask={routing.openTask}
        />
      )}
    </div>
  )
}

const TasksLink = ({
  open,
  current,
  pending,
}: {
  open: () => void
  current: boolean
  pending: number
}) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="sidebar-tasks"
      aria-label={t('任务')}
      aria-description={pending ? t('待处理') + ' ' + pending : undefined}
      aria-current={current ? 'page' : undefined}
      onClick={open}
    >
      <NavigationIcon name="tasks" />
      <span className="sidebar-action-label">{t('任务')}</span>
      {pending > 0 && (
        <small className="navigation-count" aria-hidden="true">
          {pending}
        </small>
      )}
    </button>
  )
}

const ProjectTasks = ({
  state,
  activeTask,
  openTask,
}: {
  state: WorkspaceSnapshot
  activeTask: string
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const grouped = new Map<string, Task[]>()
  const tasks = state.tasks
    .filter((task) => task.purpose !== 'role_trial')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
  for (const task of tasks) {
    const group = grouped.get(task.projectId) ?? []
    group.push(task)
    grouped.set(task.projectId, group)
  }
  if (!state.projects.length) return null
  return (
    <section className="sidebar-recent" aria-label={t('项目')}>
      <h2>{t('项目')}</h2>
      {state.projects.map((project) => (
        <div className="sidebar-project" key={project.id}>
          <h3>
            <NavigationIcon name="projects" />
            {project.name}
          </h3>
          {(grouped.get(project.id) ?? []).map((task) => (
            <button
              type="button"
              key={task.id}
              data-sidebar-task-id={task.id}
              aria-current={activeTask === task.id ? 'page' : undefined}
              onClick={() => openTask(task.id)}
              title={`${task.title} · ${t(taskLabels[task.status])}`}
            >
              <i data-status={task.status} aria-hidden="true" />
              <span>{task.title}</span>
            </button>
          ))}
        </div>
      ))}
    </section>
  )
}
