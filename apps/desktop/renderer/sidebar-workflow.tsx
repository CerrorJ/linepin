import type { Project, Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { useI18n } from './preferences'
import { CreationMark } from './creation-mark'
import { taskLabels } from './task-status'
import type { NavigationId } from './navigation'
import { NavigationIcon } from './navigation-icon'
import type { WorkspaceActions } from './use-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

type Routing = ReturnType<typeof useWorkspaceNavigation>

export const SidebarWorkflow = ({
  actions,
  routing,
  navigate,
}: {
  actions: WorkspaceActions
  routing: Routing
  navigate: (page: NavigationId) => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  const { projectId, taskId } = routing.taskContext
  const recent = recentProjectTasks(state?.tasks ?? [])
  const hasRecentSelection = recent.get(projectId)?.some((task) => task.id === taskId)
  const pending = state ? taskGroups(state).pending.length : 0
  const changingPage = routing.taskCreation !== null || routing.settingsOpen
  return (
    <div className="sidebar-workflow">
      <button
        type="button"
        className="primary sidebar-launch"
        aria-label={t('发起任务')}
        aria-current={routing.taskCreation !== null && !routing.settingsOpen ? 'page' : undefined}
        disabled={!state}
        onClick={() => routing.openTaskCreate({ projectId, locked: false })}
      >
        <CreationMark />
        <span className="create-trigger-label">{t('发起任务')}</span>
      </button>
      <TasksLink
        open={() => navigate('tasks')}
        current={routing.page === 'tasks' && !hasRecentSelection && !changingPage}
        pending={pending}
      />
      <SidebarProjectsSection
        state={state}
        routing={routing}
        changingPage={changingPage}
        manage={() => navigate('projects')}
        recent={recent}
      />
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
      data-page="tasks"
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

const SidebarProjectsSection = ({
  state,
  routing,
  changingPage,
  manage,
  recent,
}: {
  state: WorkspaceSnapshot | undefined
  routing: Routing
  changingPage: boolean
  manage: () => void
  recent: Map<string, Task[]>
}) => {
  const { t } = useI18n()
  const { projectId, taskId } = routing.taskContext
  const inCatalog = routing.page === 'projects' && !projectId && !changingPage
  return (
    <div className="sidebar-projects">
      <button
        type="button"
        className="sidebar-tasks sidebar-projects-link"
        data-page="projects"
        aria-label={t('项目管理')}
        aria-current={inCatalog ? 'page' : undefined}
        onClick={manage}
      >
        <NavigationIcon name="projects" />
        <span className="sidebar-action-label">{t('项目管理')}</span>
      </button>
      {state && (
        <SidebarProjects
          state={state}
          recent={recent}
          routing={routing}
          activeTask={changingPage ? '' : taskId}
        />
      )}
    </div>
  )
}

const SidebarProjects = ({
  state,
  routing,
  activeTask,
  recent,
}: {
  state: WorkspaceSnapshot
  routing: Routing
  activeTask: string
  recent: Map<string, Task[]>
}) => {
  const { t } = useI18n()
  if (!state.projects.length) return null
  return (
    <section className="sidebar-recent" aria-label={t('项目')}>
      {[...state.projects]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((project) => (
          <SidebarProject
            key={project.id}
            project={project}
            tasks={recent.get(project.id) ?? []}
            routing={routing}
            activeTask={activeTask}
          />
        ))}
    </section>
  )
}

const recentProjectTasks = (tasks: Task[]) => {
  const groups = new Map<string, Task[]>()
  const ordered = tasks
    .filter((task) => task.purpose !== 'role_trial')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
  for (const task of ordered) {
    const group = groups.get(task.projectId) ?? []
    if (group.length < 3) group.push(task)
    groups.set(task.projectId, group)
  }
  return groups
}

const SidebarProject = ({
  project,
  tasks,
  routing,
  activeTask,
}: {
  project: Project
  tasks: Task[]
  routing: Routing
  activeTask: string
}) => {
  const { t } = useI18n()
  const activeProject = routing.page === 'projects' && routing.taskContext.projectId === project.id
  const current = activeProject && !routing.settingsOpen && routing.taskCreation === null
  const launchLabel = `${t('新建项目任务')} · ${project.name}`
  return (
    <div className="sidebar-project" data-sidebar-project-id={project.id}>
      <div className="sidebar-project-row">
        <button
          type="button"
          title={project.name}
          aria-current={current ? 'page' : undefined}
          onClick={() => routing.openProject(project.id)}
        >
          <NavigationIcon name="projects" />
          <span>{project.name}</span>
        </button>
        <button
          type="button"
          className="sidebar-project-create"
          aria-label={launchLabel}
          title={launchLabel}
          disabled={routing.taskCreation !== null}
          onClick={() => routing.openTaskCreate({ projectId: project.id, locked: true })}
        >
          <CreationMark />
        </button>
      </div>
      {tasks.map((task) => (
        <SidebarProjectTask
          key={task.id}
          task={task}
          active={activeTask === task.id}
          open={routing.openTask}
        />
      ))}
    </div>
  )
}

const SidebarProjectTask = ({
  task,
  active,
  open,
}: {
  task: Task
  active: boolean
  open: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="sidebar-project-task"
      data-sidebar-task-id={task.id}
      aria-current={active ? 'page' : undefined}
      onClick={() => open(task.id)}
      title={`${task.title} · ${t(taskLabels[task.status])}`}
    >
      <i data-status={task.status} aria-hidden="true" />
      <span>{task.title}</span>
    </button>
  )
}
