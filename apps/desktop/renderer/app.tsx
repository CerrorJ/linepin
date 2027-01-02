import { directWorkspace, projectLabel } from './direct-workspace'
import { useConversationDrafts, type DraftStore } from './conversation-drafts'
import { useI18n, PreferencesProvider } from './preferences'
import './desktop-api'
import { useWorkspace, type WorkspaceActions } from './use-workspace'
import type { NavigationId, TaskEntry } from './navigation'
import { useWorkspaceNavigation } from './use-workspace-navigation'
import { Sidebar } from './sidebar'
import { AttentionPage } from './attention-page'
import { BuiltinExecutorRunner } from './builtin-executors'
import { CatalogPage, isCatalog, type RoleNavigation } from './catalog-pages'
import { SettingsPage } from './settings-page'
import { SkillPage } from './skill-page'
import { SchedulePage } from './schedule-page'
import { QuickTaskCreate } from './quick-task-create'
import { useRoleNavigation } from './use-role-navigation'
import { useNotificationNavigation } from './use-notification-navigation'
import { WorkspaceNotices } from './workspace-notices'
import { SidebarWorkflow } from './sidebar-workflow'
import { usePalette } from './use-palette'
import { useInlineValidation } from './inline-validation'
import { LaunchRequestsProvider } from './launch-requests'
import { ErrorBoundary } from './error-boundary'
import { ReviewNotesProvider } from './review-notes'

export const App = () => (
  <PreferencesProvider>
    <LaunchRequestsProvider>
      <ReviewNotesProvider>
        <ErrorBoundary>
          <AppShell />
        </ErrorBoundary>
      </ReviewNotesProvider>
    </LaunchRequestsProvider>
  </PreferencesProvider>
)

const AppShell = () => {
  useInlineValidation()
  const routing = useWorkspaceNavigation()
  const roles = useRoleNavigation(routing.navigate)
  useNotificationNavigation(routing.openTask)
  const actions = useWorkspace()
  const navigate = roles.navigate
  const { t } = useI18n()
  const projectName = openProjectName(actions.state, routing.taskContext.taskId, t)
  const palette = usePalette(actions.state, routing, navigate)
  return (
    <div className="workspace">
      <Sidebar
        page={sidebarPage(routing.settingsOpen, routing.draftProjectId, routing.page)}
        running={Boolean(actions.state?.runs.some((run) => run.processState === 'active'))}
        navigate={navigate}
        workflow={
          <SidebarWorkflow
            actions={actions}
            routing={routing}
            navigate={navigate}
            search={palette.show}
          />
        }
      />
      <PageFrame
        {...routing}
        actions={actions}
        projectName={projectName}
        roleReturn={roles.roleReturn}
        returnRole={roles.returnRole}
        roleNavigation={roles.roleNavigation}
        configureRole={roles.configureRole}
        navigate={navigate}
      />
      {palette.element}
      <BuiltinExecutorRunner actions={actions} />
    </div>
  )
}

const openProjectName = (
  state: WorkspaceActions['state'],
  taskId: string,
  t: (text: string) => string,
) => {
  const task = state?.tasks.find((item) => item.id === taskId)
  return projectLabel(
    state?.projects.find((item) => item.id === task?.projectId),
    t,
  )
}

interface PageFrameProps extends PageContentProps {
  draftProjectId: string
  closeTaskCreate: () => void
  finishTaskCreate: (id: string) => void
  openProject: (id: string) => void
  settingsOpen: boolean
  closeSettings: () => void
  projectName: string | undefined
}

const PageFrame = (props: PageFrameProps) => {
  const drafts = useConversationDrafts()
  const { projectName, draftProjectId, settingsOpen, actions, closeSettings } = props
  return (
    <main className="main-shell">
      <TopBar projectName={draftProjectId || settingsOpen ? undefined : projectName} />
      <WorkspaceNotices
        state={actions.state}
        place={[props.page, props.entry.taskId, draftProjectId, settingsOpen].join(':')}
      />
      <div className="workspace-primary" hidden={Boolean(draftProjectId) || settingsOpen}>
        <div className="page-content">
          <ErrorBoundary resetKey={`${props.page}:${props.entry.taskId}`}>
            <PageContent {...props} />
          </ErrorBoundary>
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
          <ErrorBoundary>
            <SettingsPage actions={actions} openTask={props.openTask} close={closeSettings} />
          </ErrorBoundary>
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
  openProject,
  navigate,
  projectId,
  hidden,
}: Pick<
  PageFrameProps,
  'actions' | 'finishTaskCreate' | 'closeTaskCreate' | 'openProject' | 'navigate'
> & {
  drafts: DraftStore
  projectId: string
  hidden: boolean
}) => {
  const available =
    projectId === directWorkspace || actions.state?.projects.some((item) => item.id === projectId)
  return (
    <div className="page-content conversation-page" hidden={hidden}>
      {available && (
        <QuickTaskCreate
          drafts={drafts}
          workspace={projectId}
          selectWorkspace={openProject}
          actions={actions}
          created={finishTaskCreate}
          cancel={closeTaskCreate}
          openMembers={() => navigate('roles')}
        />
      )}
    </div>
  )
}

/** 顶栏始终存在：它同时是窗口的拖动区域，没有项目上下文时留空。 */
const TopBar = ({ projectName }: { projectName: string | undefined }) => {
  const { t } = useI18n()
  return (
    <div className="topbar">
      {projectName && (
        <div className="breadcrumbs">
          <span>{t('项目')}</span>
          <span>/</span>
          <strong>{projectName}</strong>
        </div>
      )}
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
  if (page === 'schedules') return <SchedulePage actions={actions} openTask={openTask} />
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
  return (
    <button type="button" className="quiet" onClick={onReturn}>
      {t('返回角色配置')}
    </button>
  )
}

/** 设置与新对话页覆盖在当前页面之上，侧栏高亮跟随实际可见的页面。 */
const sidebarPage = (settingsOpen: boolean, draftProjectId: string, page: NavigationId) => {
  if (settingsOpen) return 'settings'
  return draftProjectId ? 'projects' : page
}
