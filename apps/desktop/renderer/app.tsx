import { useConversationDrafts, type DraftStore } from './conversation-drafts'
import { useI18n, PreferencesProvider } from './preferences'
import './desktop-api'
import { useWorkspace, type WorkspaceActions } from './use-workspace'
import type { NavigationId, TaskEntry } from './navigation'
import { useWorkspaceNavigation } from './use-workspace-navigation'
import { Sidebar } from './sidebar'
import { AttentionPage } from './attention-page'
import { AutoReadinessRunner } from './auto-readiness-runner'
import { BuiltinExecutorRunner } from './builtin-executors'
import { CatalogPage, isCatalog, type RoleNavigation } from './catalog-pages'
import { SettingsPage } from './settings-page'
import { SkillPage } from './skill-page'
import { QuickTaskCreate } from './quick-task-create'
import { useRoleNavigation } from './use-role-navigation'
import { useNotificationNavigation } from './use-notification-navigation'
import { WorkspaceNotices } from './workspace-notices'
import { SidebarWorkflow } from './sidebar-workflow'
import { LaunchRequestsProvider } from './launch-requests'

export const App = () => (
  <PreferencesProvider>
    <LaunchRequestsProvider>
      <AppShell />
    </LaunchRequestsProvider>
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
        page={sidebarPage(routing.settingsOpen, routing.draftProjectId, page)}
        running={Boolean(actions.state?.runs.some((run) => run.processState === 'active'))}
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
        navigate={navigate}
      />
      <BuiltinExecutorRunner actions={actions} />
      <AutoReadinessRunner
        actions={actions}
        projectId={routing.taskContext.projectId || routing.draftProjectId}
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
  const drafts = useConversationDrafts()
  const { projectName, draftProjectId, settingsOpen, actions, closeSettings } = props
  return (
    <main className="main-shell">
      <WorkspaceNotices />
      <div className="workspace-primary" hidden={Boolean(draftProjectId) || settingsOpen}>
        {projectName && <WorkspaceHeader projectName={projectName} />}
        <div className="page-content">
          <PageContent {...props} />
        </div>
      </div>
      {draftProjectId && (
        <CreatePage
          key={draftProjectId}
          drafts={drafts}
          {...props}
          projectId={draftProjectId}
          hidden={settingsOpen}
        />
      )}
      {settingsOpen && (
        <div className="page-content">
          <SettingsPage actions={actions} openTask={props.openTask} close={closeSettings} />
        </div>
      )}
    </main>
  )
}

const CreatePage = ({
  drafts,
  actions,
  finishTaskCreate,
  closeTaskCreate,
  navigate,
  projectId,
  hidden,
}: Pick<PageFrameProps, 'actions' | 'finishTaskCreate' | 'closeTaskCreate' | 'navigate'> & {
  drafts: DraftStore
  projectId: string
  hidden: boolean
}) => {
  const project = actions.state?.projects.find((item) => item.id === projectId)
  return (
    <div className="page-content conversation-page" hidden={hidden}>
      {project && (
        <QuickTaskCreate
          drafts={drafts}
          project={project}
          actions={actions}
          created={finishTaskCreate}
          cancel={closeTaskCreate}
          openMembers={() => navigate('roles')}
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

interface PageContentProps {
  configureRole: (id: string) => void
  navigate: (page: NavigationId) => void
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
        navigate={props.navigate}
        actions={actions}
        roleNavigation={roleNavigation}
        openTask={openTask}
        entry={entry}
        openTaskCreate={openTaskCreate}
        setTaskContext={setTaskContext}
      />
    )
  if (page === 'attention') return <AttentionPage actions={actions} openTask={openTask} />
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

/** 设置与新对话页覆盖在当前页面之上，侧栏高亮跟随实际可见的页面。 */
const sidebarPage = (settingsOpen: boolean, draftProjectId: string, page: NavigationId) => {
  if (settingsOpen) return 'settings'
  return draftProjectId ? 'projects' : page
}
