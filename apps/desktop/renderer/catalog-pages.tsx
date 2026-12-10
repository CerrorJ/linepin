import type { TaskCreation } from './use-workspace-navigation'
import type { WorkspaceActions } from './use-workspace'
import type { NavigationId } from './navigation'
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
  openProjectTasks,
  projectEntry,
  openTaskCreate,
  setTaskContext,
}: {
  page: CatalogId
  actions: WorkspaceActions
  roleNavigation: RoleNavigation
  openTask: (id: string) => void
  openProjectTasks: (id: string) => void
  projectEntry: { projectId: string; visit: number }
  openTaskCreate: (source: TaskCreation) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const { t } = useI18n()
  const [title, description] = titles[page]
  if (page === 'roles' && actions.state)
    return <RoleSetup state={actions.state} actions={actions} {...roleNavigation} />
  if (page === 'projects' && actions.state)
    return (
      <ProjectSetup
        key={projectEntry.visit}
        initialProjectId={projectEntry.projectId}
        state={actions.state}
        actions={actions}
        openTask={openTask}
        openProjectTasks={openProjectTasks}
        openTaskCreate={openTaskCreate}
        setTaskContext={setTaskContext}
      />
    )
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
