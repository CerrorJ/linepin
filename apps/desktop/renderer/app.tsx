import { useI18n, PreferencesProvider, AppearanceSettings } from './preferences'
import './desktop-api'
import { useWorkspace, type WorkspaceActions } from './use-workspace'
import { navigation, type NavigationId, type TaskEntry } from './navigation'
import { useWorkspaceNavigation } from './use-workspace-navigation'
import { NavigationIcon } from './navigation-icon'
import { CatalogPage, isCatalog, type RoleNavigation } from './catalog-pages'
import { WorkspaceHome } from './workspace-home'
import { SettingsPage } from './settings-page'
import { SkillPage } from './skill-page'
import { TasksPage } from './tasks-page'
import { useRoleNavigation } from './use-role-navigation'
import { useNotificationNavigation } from './use-notification-navigation'
import { SidebarWorkflow } from './sidebar-workflow'
import { CliStatusBar } from './cli-status-bar'

export const App = () => (
  <PreferencesProvider>
    <AppShell />
  </PreferencesProvider>
)

const AppShell = () => {
  const routing = useWorkspaceNavigation()
  const { page, taskEntry, openTask, openProjectTasks } = routing
  const roles = useRoleNavigation(routing.navigate)
  useNotificationNavigation(openTask)
  const actions = useWorkspace()
  const navigate = roles.navigate
  return (
    <div className="workspace">
      <Sidebar
        page={page}
        navigate={navigate}
        actions={actions}
        workflow={<SidebarWorkflow actions={actions} routing={routing} />}
      />
      <main className="main-shell">
        <WorkspaceHeader page={page} />
        <div className="page-content">
          <PageContent
            page={page}
            taskEntry={taskEntry}
            setTaskProjectId={routing.setTaskProjectId}
            projectEntry={routing.projectEntry}
            actions={actions}
            navigate={navigate}
            openTask={openTask}
            openProjectTasks={openProjectTasks}
            openProject={routing.openProject}
            roleReturn={roles.roleReturn}
            returnRole={roles.returnRole}
            roleNavigation={roles.roleNavigation}
            configureRole={roles.configureRole}
          />
        </div>
      </main>
      <CliStatusBar
        state={actions.state}
        snapshotAvailable={actions.snapshotAvailable}
        openTask={openTask}
      />
    </div>
  )
}

const WorkspaceHeader = ({ page }: { page: NavigationId }) => {
  const { t } = useI18n()
  return (
    <div className="topbar">
      <div className="breadcrumbs">
        <span>{t('工作空间')}</span>
        <span>/</span>
        <strong>{t(navigation.find((item) => item.id === page)!.label)}</strong>
      </div>
      <div className="topbar-actions">
        <span className="local-mode">{t('本机执行')}</span>
        <AppearanceSettings />
      </div>
    </div>
  )
}

interface SidebarProps {
  page: NavigationId
  navigate: (page: NavigationId) => void
  actions: WorkspaceActions
  workflow: React.ReactNode
}
const Sidebar = ({ page, navigate, actions, workflow }: SidebarProps) => {
  const { t } = useI18n()
  const tasks = actions.state?.tasks.filter((item) => item.purpose !== 'role_trial')
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="./brand/mark.svg" alt="" width="34" />
        <div>
          <strong>
            Linepin <span>· 拾线</span>
          </strong>
          <span>{t('AI 编程协作工作台')}</span>
        </div>
      </div>
      {workflow}
      <nav className="primary-navigation" aria-label={t('主导航')}>
        {navigation.map((item) => (
          <button
            key={item.id}
            aria-label={t(item.label)}
            aria-current={page === item.id ? 'page' : undefined}
            onClick={() => navigate(item.id)}
          >
            <NavigationIcon name={item.id} />
            <span>{t(item.label)}</span>
            {item.id === 'tasks' && tasks?.length ? (
              <small className="navigation-count">{tasks.length}</small>
            ) : null}
          </button>
        ))}
      </nav>
      <SidebarFooter />
    </aside>
  )
}
const SidebarFooter = () => {
  const { t } = useI18n()
  return (
    <div className="sidebar-bottom">
      <p>{t('关闭窗口后继续运行；从托盘或系统菜单完全退出。')}</p>
      <div className="local-owner">
        <span className="owner-avatar">L</span>
        <div>
          {t('本机所有者')}
          <small>{t('个人工作空间')}</small>
        </div>
      </div>
    </div>
  )
}

interface PageContentProps {
  configureRole: (id: string) => void
  page: NavigationId
  taskEntry: TaskEntry
  setTaskProjectId: (projectId: string) => void
  projectEntry: { projectId: string; visit: number }
  actions: WorkspaceActions
  navigate: (page: NavigationId) => void
  openTask: (id: string) => void
  openProjectTasks: (id: string) => void
  openProject: (id: string) => void
  roleReturn: boolean
  returnRole: () => void
  roleNavigation: RoleNavigation
}
const PageContent = ({
  configureRole,
  page,
  taskEntry,
  setTaskProjectId,
  projectEntry,
  actions,
  navigate,
  openTask,
  openProjectTasks,
  openProject,
  roleReturn,
  returnRole,
  roleNavigation,
}: PageContentProps) => {
  if (page === 'home')
    return (
      <WorkspaceHome
        actions={actions}
        navigate={navigate}
        openTask={openTask}
        openProject={openProject}
      />
    )
  if (isCatalog(page))
    return (
      <CatalogPage
        page={page}
        actions={actions}
        roleNavigation={roleNavigation}
        openTask={openTask}
        openProjectTasks={openProjectTasks}
        projectEntry={projectEntry}
      />
    )
  if (page === 'settings') return <SettingsPage actions={actions} configureRole={configureRole} />
  if (page === 'skills')
    return <SkillsWithReturn actions={actions} onReturn={roleReturn ? returnRole : undefined} />
  return (
    <TasksPage
      key={taskEntry.visit}
      actions={actions}
      taskEntry={taskEntry}
      setTaskProjectId={setTaskProjectId}
    />
  )
}

const SkillsWithReturn = ({
  actions,
  onReturn,
}: {
  actions: WorkspaceActions
  onReturn: (() => void) | undefined
}) => (
  <>
    {onReturn && <ReturnToRole onReturn={onReturn} />}
    <SkillPage actions={actions} />
  </>
)

const ReturnToRole = ({ onReturn }: { onReturn: () => void }) => {
  const { t } = useI18n()
  return <button onClick={onReturn}>{t('返回角色配置')}</button>
}
