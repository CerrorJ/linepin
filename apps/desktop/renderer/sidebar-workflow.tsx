import type { Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { TaskCreate } from './task-create'
import { taskLabels } from './task-status'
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
    routing.page === 'tasks' ? routing.taskProjectId : routing.projectEntry.projectId
  const pending = taskGroups(state).pending.length
  return (
    <div className="sidebar-workflow">
      <TaskCreate
        key={projectId}
        projects={state.projects}
        roles={latestVersions(state.roles)}
        actions={actions}
        initialProjectId={projectId}
        onCreated={routing.openTask}
        trigger="发起任务"
        quick
      />
      <button
        type="button"
        className="sidebar-attention"
        aria-label={`${t('待我处理')} ${pending}`}
        title={t('待我处理')}
        onClick={routing.openPendingTasks}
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
      <RecentProjects state={state} openTask={routing.openTask} />
    </div>
  )
}

const RecentProjects = ({
  state,
  openTask,
}: {
  state: WorkspaceSnapshot
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const grouped = new Map<string, Task[]>()
  const tasks = state.tasks
    .filter((task) => task.purpose !== 'role_trial')
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
  for (const task of tasks) {
    const group = grouped.get(task.projectId) ?? []
    if (group.length < 3) group.push(task)
    grouped.set(task.projectId, group)
  }
  const projects = Array.from(grouped).slice(0, 4)
  if (!projects.length) return null
  return (
    <details className="sidebar-recent">
      <summary>{t('最近项目任务')}</summary>
      {projects.map(([projectId, recent]) => (
        <div key={projectId}>
          <h3>{state.projects.find((project) => project.id === projectId)?.name ?? projectId}</h3>
          {recent.map((task) => (
            <button
              type="button"
              key={task.id}
              onClick={() => openTask(task.id)}
              title={`${task.title} · ${t(taskLabels[task.status])}`}
            >
              {task.title}
            </button>
          ))}
        </div>
      ))}
    </details>
  )
}
