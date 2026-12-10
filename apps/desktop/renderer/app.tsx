import { useI18n, PreferencesProvider } from './preferences'
import './desktop-api'
import { useWorkspace, type WorkspaceActions } from './use-workspace'
import { navigation, type NavigationId, type TaskEntry } from './navigation'
import { useWorkspaceNavigation } from './use-workspace-navigation'
import { NavigationIcon } from './navigation-icon'
import { CatalogPage, isCatalog, type RoleNavigation } from './catalog-pages'
import { SettingsPage } from './settings-page'
import { SkillPage } from './skill-page'
import { TasksPage } from './tasks-page'
import { QuickTaskCreate } from './quick-task-create'
import { latestVersions } from './object-versions'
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
  const task = actions.state?.tasks.find((item) => item.id === routing.taskContext.taskId)
  const project = actions.state?.projects.find((item) => item.id === task?.projectId)
  return (
    <div className="workspace">
      <Sidebar
        page={routing.settingsOpen ? 'settings' : page}
        navigate={navigate}
        workflow={
          <SidebarWorkflow
            actions={actions}
            routing={routing}
            openTasks={() => navigate('tasks')}
          />
        }
      />
      <PageFrame
        page={page}
        taskEntry={taskEntry}
        setTaskContext={routing.setTaskContext}
        projectEntry={routing.projectEntry}
        actions={actions}
        openTask={openTask}
        closeTaskCreate={routing.closeTaskCreate}
        finishTaskCreate={routing.finishTaskCreate}
        creationProject={routing.creationProject}
        settingsOpen={routing.settingsOpen}
        closeSettings={routing.closeSettings}
        projectName={project?.name}
        openProjectTasks={openProjectTasks}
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
  creationProject: string | null
  closeTaskCreate: () => void
  finishTaskCreate: (id: string) => void
  settingsOpen: boolean
  closeSettings: () => void
  projectName: string | undefined
}

const PageFrame = (props: PageFrameProps) => {
  const { projectName, creationProject, settingsOpen, actions, configureRole, closeSettings } =
    props
  return (
    <main className="main-shell">
      <div className="workspace-primary" hidden={creationProject !== null || settingsOpen}>
        {projectName && <WorkspaceHeader projectName={projectName} />}
        <div className="page-content">
          <PageContent {...props} />
        </div>
      </div>
      {creationProject !== null && (
        <CreatePage {...props} projectId={creationProject} hidden={settingsOpen} />
      )}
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
}) => (
  <div className="page-content" hidden={hidden}>
    {actions.state && (
      <QuickTaskCreate
        context={{
          projects: actions.state.projects,
          roles: latestVersions(actions.state.roles),
          actions,
          initialProjectId: projectId,
          onCreated: finishTaskCreate,
        }}
        cancel={closeTaskCreate}
      />
    )}
  </div>
)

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
            .filter((item) => item.id !== 'tasks')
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
  taskEntry: TaskEntry
  setTaskContext: (context: { projectId: string; taskId: string }) => void
  projectEntry: { projectId: string; visit: number }
  actions: WorkspaceActions
  openTask: (id: string) => void
  openProjectTasks: (id: string) => void
  roleReturn: boolean
  returnRole: () => void
  roleNavigation: RoleNavigation
}
const PageContent = (props: PageContentProps) => {
  const {
    page,
    projectEntry,
    actions,
    openTask,
    openProjectTasks,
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
        openProjectTasks={openProjectTasks}
        projectEntry={projectEntry}
      />
    )
  if (page === 'skills')
    return <SkillsWithReturn actions={actions} onReturn={roleReturn ? returnRole : undefined} />
  return <TaskPageEntry {...props} />
}

const TaskPageEntry = ({
  taskEntry,
  actions,
  setTaskContext,
}: Pick<PageContentProps, 'taskEntry' | 'actions' | 'setTaskContext'>) => (
  <TasksPage
    key={taskEntry.visit}
    actions={actions}
    taskEntry={taskEntry}
    setTaskContext={setTaskContext}
  />
)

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
