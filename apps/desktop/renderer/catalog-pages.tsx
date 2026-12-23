import type { WorkspaceActions } from './use-workspace'
import type { NavigationId, TaskEntry } from './navigation'
import { PageHeading } from './page-heading'
import { ProjectSetup } from './project-setup'
import { RoleSetup, roleCatalogDescription } from './role-setup'
import { TeamSetup } from './team-setup'
import { useI18n } from './preferences'

const titles = {
  projects: ['项目', '每一项工作，都有清晰的归属。'],
  roles: ['角色', roleCatalogDescription],
  teams: ['团队', '让不同角色，围绕共同目标协作。'],
} as const
type CatalogId = keyof typeof titles
export const isCatalog = (page: NavigationId): page is CatalogId => page in titles

export interface RoleNavigation {
  visitSkills: (id?: string) => void
  initialRoleId?: string
  resume: boolean
  resumed: () => void
}
export const CatalogPage = ({
  page,
  navigate,
  actions,
  roleNavigation,
  openTask,
  entry,
  openTaskCreate,
  setTaskContext,
}: {
  page: CatalogId
  navigate: (page: NavigationId) => void
  actions: WorkspaceActions
  roleNavigation: RoleNavigation
  openTask: (id: string) => void
  entry: TaskEntry
  openTaskCreate: (projectId: string) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const { t } = useI18n()
  const [title, description] = titles[page]
  if (page === 'roles' && actions.state)
    return (
      <>
        <MembersTabs page={page} navigate={navigate} />
        <RoleSetup state={actions.state} actions={actions} {...roleNavigation} />
      </>
    )
  if (page === 'projects' && actions.state)
    return (
      <ProjectEntry
        {...{ entry, actions, openTask, openTaskCreate, setTaskContext }}
        openSchedules={() => navigate('schedules')}
      />
    )
  if (page === 'teams' && actions.state)
    return (
      <>
        <MembersTabs page={page} navigate={navigate} />
        <TeamSetup state={actions.state} actions={actions} />
      </>
    )
  return (
    <>
      <PageHeading title={title} description={description} />
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      <p role="status">{t('正在读取内核状态…')}</p>
    </>
  )
}

const ProjectEntry = ({
  entry,
  actions,
  openTask,
  openSchedules,
  openTaskCreate,
  setTaskContext,
}: {
  entry: TaskEntry
  openSchedules: () => void
  actions: WorkspaceActions
  openTask: (id: string) => void
  openTaskCreate: (projectId: string) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  if (!state) return null
  const task = state.tasks.find((item) => item.id === entry.taskId)
  if (entry.taskId && !task) return <p role="status">{t('正在读取对话…')}</p>
  return (
    <ProjectSetup
      key={entry.visit}
      entry={entry}
      state={state}
      actions={actions}
      openTask={openTask}
      openSchedules={openSchedules}
      openTaskCreate={openTaskCreate}
      setTaskContext={setTaskContext}
    />
  )
}

/** 成员页：执行者（角色）与团队共用一个入口，用页签切换。 */
const MembersTabs = ({
  page,
  navigate,
}: {
  page: 'roles' | 'teams'
  navigate: (page: NavigationId) => void
}) => {
  const { t } = useI18n()
  return (
    <div className="tabs" role="group" aria-label={t('成员')}>
      {(['roles', 'teams'] as const).map((id) => (
        <button
          type="button"
          className="tab"
          key={id}
          aria-pressed={page === id}
          onClick={() => navigate(id)}
        >
          {t(id === 'roles' ? '角色' : '团队')}
        </button>
      ))}
    </div>
  )
}
