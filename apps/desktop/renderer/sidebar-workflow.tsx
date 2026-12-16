import type { Project, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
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
  const state = actions.state
  const changingPage = routing.settingsOpen || Boolean(routing.draftProjectId)
  return (
    <div className="sidebar-workflow">
      <SidebarActions state={state} routing={routing} navigate={navigate} active={!changingPage} />
      <SidebarProjectsSection
        state={state}
        routing={routing}
        active={!changingPage}
        manage={() => navigate('projects')}
      />
    </div>
  )
}

/** 新对话默认进入当前项目，否则进入最近创建的项目；没有项目时先去添加项目。 */
const SidebarActions = ({
  state,
  routing,
  navigate,
  active,
}: {
  state: WorkspaceSnapshot | undefined
  routing: Routing
  navigate: (page: NavigationId) => void
  active: boolean
}) => {
  const { t } = useI18n()
  const pending = state ? taskGroups(state).pending.length : 0
  const target = routing.taskContext.projectId || latestProjectId(state)
  return (
    <div className="sidebar-actions">
      <button
        type="button"
        className="sidebar-new-chat"
        aria-label={t('新对话')}
        title={t('新对话')}
        disabled={Boolean(routing.draftProjectId)}
        onClick={() => (target ? routing.openTaskCreate(target) : navigate('projects'))}
      >
        <CreationMark />
        <span>{t('新对话')}</span>
      </button>
      <button
        type="button"
        className="sidebar-attention"
        aria-label={t('需要你处理')}
        aria-description={pending ? `${t('待处理')} ${pending}` : undefined}
        title={t('需要你处理')}
        data-page="attention"
        aria-current={active && routing.page === 'attention' ? 'page' : undefined}
        onClick={() => navigate('attention')}
      >
        <NavigationIcon name="attention" />
        <span>{t('需要你处理')}</span>
        {pending > 0 && <small className="navigation-count">{pending}</small>}
      </button>
    </div>
  )
}

const latestProjectId = (state: WorkspaceSnapshot | undefined) =>
  [...(state?.projects ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id ?? ''

const SidebarProjectsSection = ({
  state,
  routing,
  active,
  manage,
}: {
  state: WorkspaceSnapshot | undefined
  routing: Routing
  active: boolean
  manage: () => void
}) => {
  const { t } = useI18n()
  const { projectId, taskId } = routing.taskContext
  const inCatalog = routing.page === 'projects' && !projectId && active
  return (
    <div className="sidebar-projects">
      <button
        type="button"
        className="sidebar-projects-link"
        data-page="projects"
        aria-label={t('全部项目')}
        aria-current={inCatalog ? 'page' : undefined}
        onClick={manage}
      >
        <NavigationIcon name="projects" />
        <span className="sidebar-action-label">{t('项目')}</span>
      </button>
      {state && (
        <SidebarProjects
          state={state}
          activeProjectId={routing.settingsOpen ? '' : routing.draftProjectId || projectId}
          routing={routing}
          activeTask={active ? taskId : ''}
        />
      )}
    </div>
  )
}

const SidebarProjects = ({
  state,
  routing,
  activeTask,
  activeProjectId,
}: {
  state: WorkspaceSnapshot
  routing: Routing
  activeTask: string
  activeProjectId: string
}) => {
  const { t } = useI18n()
  if (!state.projects.length) return null
  const recent = recentProjectTasks(state.tasks)
  const pending = pendingByProject(taskGroups(state).pending)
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
            current={project.id === activeProjectId}
            pending={pending.get(project.id) ?? 0}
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
    group.push(task)
    groups.set(task.projectId, group)
  }
  return groups
}

const sidebarTaskLimit = 5

/** 只列最近几条；当前打开的对话即使较早也保留在列表中，避免选中项消失。 */
const visibleTasks = (tasks: Task[], activeTask: string) => {
  const recent = tasks.slice(0, sidebarTaskLimit)
  const active = tasks.find((task) => task.id === activeTask)
  return active && !recent.includes(active) ? [...recent, active] : recent
}

const ShowAllTasks = ({ project, routing }: { project: Project; routing: Routing }) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="sidebar-show-all"
      onClick={() => routing.openProject(project.id)}
    >
      {t('显示全部')}
    </button>
  )
}

const pendingByProject = (tasks: Task[]) => {
  const counts = new Map<string, number>()
  for (const task of tasks) counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1)
  return counts
}

const SidebarProject = ({
  project,
  tasks,
  routing,
  activeTask,
  current,
  pending,
}: {
  project: Project
  tasks: Task[]
  routing: Routing
  activeTask: string
  current: boolean
  pending: number
}) => {
  const activeConversation = tasks.some((task) => task.id === activeTask)
  return (
    <div className="sidebar-project" data-sidebar-project-id={project.id}>
      <SidebarProjectRow
        project={project}
        routing={routing}
        current={current && !activeConversation}
        pending={pending}
      />
      {visibleTasks(tasks, activeTask).map((task) => (
        <SidebarProjectTask
          key={task.id}
          task={task}
          active={activeTask === task.id}
          open={routing.openTask}
        />
      ))}
      {tasks.length > sidebarTaskLimit && <ShowAllTasks project={project} routing={routing} />}
    </div>
  )
}

const SidebarProjectRow = ({
  project,
  routing,
  current,
  pending,
}: {
  project: Project
  routing: Routing
  current: boolean
  pending: number
}) => {
  const { t } = useI18n()
  const launchLabel = `${t('新建对话')} · ${project.name}`
  return (
    <div className="sidebar-project-row">
      <button
        type="button"
        title={project.name}
        aria-current={current ? 'page' : undefined}
        aria-description={pending ? `${t('待处理')} ${pending}` : undefined}
        onClick={() => routing.openProject(project.id)}
      >
        <NavigationIcon name="projects" />
        <span>{project.name}</span>
        {pending > 0 && (
          <small className="navigation-count" aria-hidden="true">
            {pending}
          </small>
        )}
      </button>
      <button
        type="button"
        className="sidebar-project-create"
        aria-label={launchLabel}
        title={launchLabel}
        disabled={Boolean(routing.draftProjectId)}
        onClick={() => routing.openTaskCreate(project.id)}
      >
        <CreationMark />
      </button>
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
