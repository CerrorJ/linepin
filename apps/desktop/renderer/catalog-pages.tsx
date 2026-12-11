import type { WorkspaceActions } from './use-workspace'
import type { NavigationId, TaskEntry } from './navigation'
import { PageHeading } from './page-heading'
import { ProjectSetup } from './project-setup'
import { RoleSetup, roleCatalogDescription } from './role-setup'
import { TeamSetup } from './team-setup'
import { useI18n } from './preferences'

const titles = {
  projects: ['项目管理', '每一项工作，都有清晰的归属。'],
  roles: ['角色管理', roleCatalogDescription],
  teams: ['团队管理', '让不同角色，围绕共同目标协作。'],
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
  actions,
  roleNavigation,
  openTask,
  entry,
  openTaskCreate,
  setTaskContext,
}: {
  page: CatalogId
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
    return <RoleSetup state={actions.state} actions={actions} {...roleNavigation} />
  if (page === 'projects' && actions.state)
    return <ProjectEntry {...{ entry, actions, openTask, openTaskCreate, setTaskContext }} />
  if (page === 'teams' && actions.state)
    return <TeamSetup state={actions.state} actions={actions} />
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
  openTaskCreate,
  setTaskContext,
}: {
  entry: TaskEntry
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
  const projectId = task?.projectId ?? entry.projectId
  return (
    <ProjectSetup
      key={entry.visit}
      initialProjectId={projectId}
      entry={entry}
      state={state}
      actions={actions}
      openTask={openTask}
      openTaskCreate={openTaskCreate}
      setTaskContext={setTaskContext}
    />
  )
}
