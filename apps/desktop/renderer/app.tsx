import { useI18n, PreferencesProvider } from './preferences'
import './desktop-api'
import { useWorkspace, type WorkspaceActions } from './use-workspace'
import { navigation, type NavigationId, type TaskEntry } from './navigation'
import { useWorkspaceNavigation } from './use-workspace-navigation'
import { NavigationIcon } from './navigation-icon'
import { CatalogPage, isCatalog, type RoleNavigation } from './catalog-pages'
import { SettingsPage } from './settings-page'
import { SkillPage } from './skill-page'
import { QuickTaskCreate } from './quick-task-create'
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
  const { page, entry, openTask } = routing
  const roles = useRoleNavigation(routing.navigate)
  useNotificationNavigation(openTask)
  const actions = useWorkspace()
  const navigate = roles.navigate
  const task = actions.state?.tasks.find((item) => item.id === routing.taskContext.taskId)
  const project = actions.state?.projects.find((item) => item.id === task?.projectId)
  return (
    <div className="workspace">
      <Sidebar
        page={routing.settingsOpen ? 'settings' : page}
        navigate={navigate}
        workflow={<SidebarWorkflow actions={actions} routing={routing} navigate={navigate} />}
      />
      <PageFrame
        page={page}
        entry={entry}
        setTaskContext={routing.setTaskContext}
        openTaskCreate={routing.openTaskCreate}
        actions={actions}
        openTask={openTask}
        closeTaskCreate={routing.closeTaskCreate}
        finishTaskCreate={routing.finishTaskCreate}
        draftProjectId={routing.draftProjectId}
        settingsOpen={routing.settingsOpen}
        closeSettings={routing.closeSettings}
        projectName={project?.name}
        roleReturn={roles.roleReturn}
        returnRole={roles.returnRole}
        roleNavigation={roles.roleNavigation}
        configureRole={roles.configureRole}
      />
      <CliStatusBar
        state={actions.state}
        snapshotAvailable={actions.snapshotAvailable}
        openTask={openTask}
      />
    </div>
  )
}

interface PageFrameProps extends PageContentProps {
  draftProjectId: string
  closeTaskCreate: () => void
  finishTaskCreate: (id: string) => void
  settingsOpen: boolean
  closeSettings: () => void
  projectName: string | undefined
}

const PageFrame = (props: PageFrameProps) => {
  const { projectName, draftProjectId, settingsOpen, actions, configureRole, closeSettings } = props
  return (
    <main className="main-shell">
      <div className="workspace-primary" hidden={Boolean(draftProjectId) || settingsOpen}>
        {projectName && <WorkspaceHeader projectName={projectName} />}
        <div className="page-content">
          <PageContent {...props} />
        </div>
      </div>
      {draftProjectId && <CreatePage {...props} projectId={draftProjectId} hidden={settingsOpen} />}
      {settingsOpen && (
        <div className="page-content">
          <SettingsPage actions={actions} configureRole={configureRole} close={closeSettings} />
        </div>
      )}
    </main>
  )
}

const CreatePage = ({
  actions,
  finishTaskCreate,
  closeTaskCreate,
  projectId,
  hidden,
}: Pick<PageFrameProps, 'actions' | 'finishTaskCreate' | 'closeTaskCreate'> & {
  projectId: string
  hidden: boolean
}) => {
  const project = actions.state?.projects.find((item) => item.id === projectId)
  return (
    <div className="page-content conversation-page" hidden={hidden}>
      {project && (
        <QuickTaskCreate
          project={project}
          actions={actions}
          created={finishTaskCreate}
          cancel={closeTaskCreate}
        />
      )}
    </div>
  )
}

const WorkspaceHeader = ({ projectName }: { projectName: string }) => {
  const { t } = useI18n()
  return (
    <div className="topbar">
      <div className="breadcrumbs">
        <span>{t('工作空间')}</span>
        <span>/</span>
        <strong>{projectName}</strong>
      </div>
    </div>
  )
}

const Sidebar = ({
  page,
  navigate,
  workflow,
}: {
  page: NavigationId
  navigate: (page: NavigationId) => void
  workflow: React.ReactNode
}) => {
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="./brand/mark.svg" alt="" width="30" />
        <strong>
          Linepin <span>拾线</span>
        </strong>
      </div>
      <nav className="sidebar-navigation" aria-label={t('主导航')}>
        {workflow}
        <div className="primary-navigation">
          {navigation
            .filter((item) => item.id !== 'projects')
            .map((item) => (
              <button
                type="button"
                key={item.id}
                aria-label={t(item.label)}
                data-page={item.id}
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                <NavigationIcon name={item.id} />
                <span>{t(item.label)}</span>
              </button>
            ))}
        </div>
      </nav>
    </aside>
  )
}

interface PageContentProps {
  configureRole: (id: string) => void
  page: NavigationId
  entry: TaskEntry
  setTaskContext: (context: { projectId: string; taskId: string }) => void
  openTaskCreate: (projectId: string) => void
  actions: WorkspaceActions
  openTask: (id: string) => void
  roleReturn: boolean
  returnRole: () => void
  roleNavigation: RoleNavigation
}
const PageContent = (props: PageContentProps) => {
  const {
    page,
    entry,
    openTaskCreate,
    setTaskContext,
    actions,
    openTask,
    roleReturn,
    returnRole,
    roleNavigation,
  } = props
  if (isCatalog(page))
    return (
      <CatalogPage
        page={page}
        actions={actions}
        roleNavigation={roleNavigation}
        openTask={openTask}
        entry={entry}
        openTaskCreate={openTaskCreate}
        setTaskContext={setTaskContext}
      />
    )
  if (page === 'skills')
    return <SkillsWithReturn actions={actions} onReturn={roleReturn ? returnRole : undefined} />
  return null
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
