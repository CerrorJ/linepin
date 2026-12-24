import { useState } from 'react'
import type { Project, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { useI18n } from './preferences'
import { NavigationIcon } from './navigation-icon'
import type { WorkspaceActions } from './use-workspace'
import { directWorkspace, projectChoice, projectLabel } from './direct-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'
import { sidebarStateLabels, sidebarTaskStates, type SidebarTaskState } from './sidebar-task-state'
import { SidebarProjectMenu } from './sidebar-project-menu'
import { SidebarTaskDelete } from './sidebar-task-delete'

type Routing = ReturnType<typeof useWorkspaceNavigation>

/**
 * 侧栏就是对话列表：每个项目下按时间列出对话，用圆点区分状态。
 * 默认列最近几条，“显示全部”在原位展开，不再跳到单独的列表页。
 */
export const SidebarProjects = ({
  state,
  actions,
  routing,
  activeTask,
  activeProjectId,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  routing: Routing
  activeTask: string
  activeProjectId: string
}) => {
  const { t } = useI18n()
  if (!state.projects.length) return null
  const groups = taskGroups(state)
  const recent = recentProjectTasks(groups.all, state, activeTask)
  const pending = pendingByProject(groups.pending)
  const states = sidebarTaskStates(state)
  return (
    <section className="sidebar-recent" aria-label={t('项目')}>
      {listedProjects(state, recent).map((project) => (
        <SidebarProject
          key={project.id}
          project={project}
          tasks={recent.get(project.id) ?? []}
          states={states}
          actions={actions}
          routing={routing}
          activeTask={activeTask}
          current={projectChoice(state, project.id) === activeProjectId}
          pending={pending.get(project.id) ?? 0}
        />
      ))}
    </section>
  )
}

/** 不选项目的对话排在最前；默认工作目录里还没有对话时不占位置。 */
const listedProjects = (state: WorkspaceSnapshot, recent: Map<string, Task[]>) =>
  state.projects
    .filter((project) => !project.isDefault || recent.has(project.id))
    .sort(
      (a, b) =>
        Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)) ||
        b.createdAt.localeCompare(a.createdAt),
    )

// 按执行和验收的最近活动排序。子步骤归到团队对话，正在查看的那一步仍保留；其余从搜索（Ctrl K）定位。
const recentProjectTasks = (tasks: Task[], state: WorkspaceSnapshot, active: string) => {
  const groups = new Map<string, Task[]>()
  const touched = new Map(tasks.map((item) => [item.id, item.createdAt]))
  const parents = new Map(tasks.map((item) => [item.id, item.parentTaskId]))
  for (const item of [...state.runs, ...state.acceptances, ...state.humanRequests]) {
    const time = ('endedAt' in item && item.endedAt) || item.createdAt
    for (const id of [item.taskId, parents.get(item.taskId)]) {
      if (id && time > (touched.get(id) ?? '')) touched.set(id, time)
    }
  }
  const ordered = tasks
    .filter((item) => !item.parentTaskId || item.id === active)
    .sort((a, b) => (touched.get(b.id) ?? '').localeCompare(touched.get(a.id) ?? ''))
  for (const task of ordered) {
    const group = groups.get(task.projectId) ?? []
    group.push(task)
    groups.set(task.projectId, group)
  }
  return groups
}

const sidebarTaskLimit = 5

/** 只列最近几条；当前打开的对话即使较早也保留在列表中，避免选中项消失。 */
const visibleTasks = (tasks: Task[], activeTask: string, expanded: boolean) => {
  if (expanded) return tasks
  const recent = tasks.slice(0, sidebarTaskLimit)
  const active = tasks.find((task) => task.id === activeTask)
  return active && !recent.includes(active) ? [...recent, active] : recent
}

const pendingByProject = (tasks: Task[]) => {
  const counts = new Map<string, number>()
  for (const task of tasks) counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1)
  return counts
}

interface ProjectContext {
  project: Project
  tasks: Task[]
  states: Map<string, SidebarTaskState>
  actions: WorkspaceActions
  routing: Routing
  activeTask: string
  current: boolean
  pending: number
}

const SidebarProject = (context: ProjectContext) => {
  const { t } = useI18n()
  const { project, tasks, states, routing, activeTask, actions } = context
  const [expanded, setExpanded] = useState(false)
  const activeConversation = tasks.some((task) => task.id === activeTask)
  return (
    <div className="sidebar-project" data-sidebar-project-id={project.id}>
      <SidebarProjectRow {...context} current={context.current && !activeConversation} />
      {visibleTasks(tasks, activeTask, expanded).map((task) => (
        <SidebarProjectTask
          key={task.id}
          task={task}
          state={states.get(task.id) ?? 'idle'}
          active={activeTask === task.id}
          open={routing.openTask}
          actions={actions}
        />
      ))}
      {tasks.length > sidebarTaskLimit && (
        <button
          type="button"
          className="nav-item sidebar-show-all"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? t('收起') : `${t('显示全部')} · ${tasks.length}`}
        </button>
      )}
    </div>
  )
}

/** 点项目名即开始该项目的新对话；项目设置与打开文件夹放在“⋯”菜单。 */
const SidebarProjectRow = ({ project, actions, routing, current, pending }: ProjectContext) => {
  const { t } = useI18n()
  return (
    <div className="sidebar-project-row">
      <button
        type="button"
        className="nav-item sidebar-project-open"
        title={`${t('新建对话')} · ${projectLabel(project, t)}`}
        aria-current={current ? 'page' : undefined}
        aria-description={pending ? `${t('待处理')} ${pending}` : undefined}
        onClick={() => routing.openProject(project.isDefault ? directWorkspace : project.id)}
      >
        <NavigationIcon name="projects" />
        <span>{projectLabel(project, t)}</span>
      </button>
      <SidebarProjectMenu project={project} actions={actions} />
    </div>
  )
}

interface SidebarTaskContext {
  task: Task
  state: SidebarTaskState
  active: boolean
  open: (id: string) => void
  actions: WorkspaceActions
}

const SidebarProjectTask = ({ task, state, active, open, actions }: SidebarTaskContext) => {
  const { t } = useI18n()
  const label = t(sidebarStateLabels[state])
  return (
    <div className="sidebar-task-row">
      <button
        type="button"
        className="nav-item sidebar-project-task"
        data-sidebar-task-id={task.id}
        data-state={state}
        aria-current={active ? 'page' : undefined}
        aria-description={label}
        onClick={() => open(task.id)}
        title={`${task.title} · ${label}`}
      >
        <i data-state={state} aria-hidden="true" />
        <span>{task.title}</span>
      </button>
      {!task.parentTaskId && <SidebarTaskDelete task={task} actions={actions} />}
    </div>
  )
}
