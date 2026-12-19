import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { taskGroups } from './task-views'
import { useI18n } from './preferences'
import { CreationMark } from './creation-mark'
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
        actions={actions}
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
  const pending = pendingCount(state)
  const target = routing.taskContext.projectId || latestProjectId(state)
  return (
    <div className="sidebar-actions">
      <button
        type="button"
        className="sidebar-new-chat"
        aria-label={t('新对话')}
        title={t('新对话')}
        onClick={() => {
          // 已在新对话页时不重复打开，只把焦点放回输入框，按钮保持可用而不显得失效。
          if (routing.draftProjectId) return focusComposer()
          if (target) routing.openTaskCreate(target)
          else navigate('projects')
        }}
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
          actions={actions}
          activeProjectId={routing.settingsOpen ? '' : routing.draftProjectId || projectId}
          routing={routing}
          activeTask={active ? taskId : ''}
        />
      )}
    </div>
  )
}

const focusComposer = () =>
  document.querySelector<HTMLTextAreaElement>('.quick-task-page textarea[name="goal"]')?.focus()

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
