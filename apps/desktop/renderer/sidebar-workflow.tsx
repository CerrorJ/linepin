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
}: {
  actions: WorkspaceActions
  routing: Routing
}) => {
  const { t } = useI18n()
  const state = actions.state
  if (!state) return null
  const projectId =
    routing.page === 'tasks' ? routing.taskContext.projectId : routing.projectEntry.projectId
  const pending = taskGroups(state).pending.length
  return (
    <div className="sidebar-workflow">
      <button
        type="button"
        className="primary sidebar-launch"
        aria-label={t('发起任务')}
        aria-current={routing.creationProject !== null ? 'page' : undefined}
        onClick={() => routing.openTaskCreate(projectId)}
      >
        <CreationMark />
        <span className="create-trigger-label">{t('发起任务')}</span>
      </button>
      <PendingTaskButton pending={pending} open={routing.openPendingTasks} />
      <button
        type="button"
        className="sidebar-all-tasks"
        aria-label={t('打开全部任务')}
        onClick={() => routing.navigate('tasks')}
      >
        <NavigationIcon name="tasks" />
        <span className="sidebar-action-label">{t('全部任务')}</span>
      </button>
      <ProjectTasks
        state={state}
        activeTask={routing.creationProject !== null ? '' : routing.taskContext.taskId}
        openTask={routing.openTask}
      />
    </div>
  )
}

const PendingTaskButton = ({ pending, open }: { pending: number; open: () => void }) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="sidebar-attention"
      aria-label={`${t('待我处理')} ${pending}`}
      title={t('待我处理')}
      onClick={open}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path
          d="M2 8.5 4 3h8l2 5.5V13H2z M2 8.5h4l1 2h2l1-2h4"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      </svg>
      <span className="sidebar-action-label">{t('待我处理')}</span>
      <span className="sidebar-attention-count">{pending}</span>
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
