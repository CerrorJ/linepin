import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { useI18n } from './preferences'
import { Icon } from './icon'
import { shortcutHint } from './shortcuts'
import { startConversation } from './start-conversation'
import { projectChoice } from './direct-workspace'
import { SidebarProjects } from './sidebar-projects'
import type { NavigationId } from './navigation'
import { NavigationIcon } from './navigation-icon'
import type { WorkspaceActions } from './use-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

type Routing = ReturnType<typeof useWorkspaceNavigation>

export const SidebarWorkflow = ({
  actions,
  routing,
  navigate,
  search,
}: {
  actions: WorkspaceActions
  routing: Routing
  navigate: (page: NavigationId) => void
  search: () => void
}) => {
  const state = actions.state
  const changingPage = routing.settingsOpen || Boolean(routing.draftProjectId)
  return (
    <div className="sidebar-workflow">
      <SidebarActions
        state={state}
        routing={routing}
        navigate={navigate}
        search={search}
        active={!changingPage}
      />
      <SidebarProjectsSection
        actions={actions}
        routing={routing}
        active={!changingPage}
        manage={() => navigate('projects')}
      />
    </div>
  )
}

const SidebarActions = ({
  state,
  routing,
  navigate,
  search,
  active,
}: {
  state: WorkspaceSnapshot | undefined
  routing: Routing
  navigate: (page: NavigationId) => void
  search: () => void
  active: boolean
}) => {
  const { t } = useI18n()
  return (
    <div className="sidebar-actions">
      <button
        type="button"
        className="nav-item sidebar-new-chat"
        aria-label={t('新对话')}
        title={t('新对话')}
        onClick={() => startConversation(state, routing)}
      >
        <Icon name="plus" />
        <span>{t('新对话')}</span>
        <kbd>{shortcutHint('create')}</kbd>
      </button>
      <button
        type="button"
        className="nav-item"
        aria-label={t('搜索与命令')}
        title={t('搜索与命令')}
        onClick={search}
      >
        <Icon name="search" />
        <span>{t('搜索')}</span>
        <kbd>{shortcutHint('palette')}</kbd>
      </button>
      <AttentionLink
        pending={pendingCount(state)}
        current={active && routing.page === 'attention'}
        open={() => navigate('attention')}
      />
      <ScheduleLink
        current={active && routing.page === 'schedules'}
        open={() => navigate('schedules')}
      />
    </div>
  )
}

const AttentionLink = ({
  pending,
  current,
  open,
}: {
  pending: number
  current: boolean
  open: () => void
}) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="nav-item sidebar-attention"
      aria-label={t('需要你处理')}
      aria-description={pending ? `${t('待处理')} ${pending}` : undefined}
      title={t('需要你处理')}
      data-page="attention"
      aria-current={current ? 'page' : undefined}
      onClick={open}
    >
      <NavigationIcon name="attention" />
      <span>{t('需要你处理')}</span>
      {pending > 0 && <small className="navigation-count">{pending}</small>}
    </button>
  )
}

const ScheduleLink = ({ current, open }: { current: boolean; open: () => void }) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="nav-item"
      title={t('定时任务')}
      data-page="schedules"
      aria-current={current ? 'page' : undefined}
      onClick={open}
    >
      <NavigationIcon name="schedules" />
      <span>{t('定时任务')}</span>
    </button>
  )
}

const SidebarProjectsSection = ({
  actions,
  routing,
  active,
  manage,
}: {
  actions: WorkspaceActions
  routing: Routing
  active: boolean
  manage: () => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  const { projectId, taskId } = routing.taskContext
  const inCatalog = routing.page === 'projects' && !projectId && active
  return (
    <div className="sidebar-projects">
      <button
        type="button"
        className="nav-item sidebar-projects-link"
        data-page="projects"
        aria-label={t('全部项目')}
        aria-current={inCatalog ? 'page' : undefined}
        onClick={manage}
      >
        <NavigationIcon name="projects" />
        <span>{t('项目')}</span>
      </button>
      {state && (
        <SidebarProjects
          state={state}
          actions={actions}
          activeProjectId={
            routing.settingsOpen ? '' : routing.draftProjectId || projectChoice(state, projectId)
          }
          routing={routing}
          activeTask={active ? taskId : ''}
        />
      )}
    </div>
  )
}

const pendingCount = (state: WorkspaceSnapshot | undefined) =>
  state
    ? taskGroups(state).pending.reduce(
        (count, task) =>
          count +
          Math.max(
            1,
            state.humanRequests.filter(
              (request) => request.taskId === task.id && request.status === 'pending',
            ).length,
          ),
        0,
      )
    : 0
