import type { TaskCreation } from './use-workspace-navigation'
import { useLayoutEffect } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { PageHeading } from './page-heading'
import { ProjectCreate } from './project-create'
import { ProjectCard } from './project-card'
import { ProjectDetail } from './project-detail'
import { useProjectCatalogSelection } from './use-project-catalog-selection'
import './project-catalog.css'
import './project-settings.css'

export const ProjectSetup = ({
  state,
  actions,
  openTask,
  openProjectTasks,
  initialProjectId = '',
  openTaskCreate,
  setTaskContext,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
  openProjectTasks: (id: string) => void
  initialProjectId?: string
  openTaskCreate: (source: TaskCreation) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const selection = useProjectCatalogSelection(state.projects, initialProjectId)
  const project = state.projects.find((item) => item.id === selection.selected)
  const projectId = project?.id ?? ''
  useLayoutEffect(() => {
    setTaskContext({ projectId, taskId: '' })
  }, [projectId, setTaskContext])
  return (
    <div className="project-page" ref={selection.root}>
      {project ? (
        <ProjectDetail
          key={project.id}
          project={project}
          state={state}
          actions={actions}
          initialTab={selection.initialTab}
          startTask={() => openTaskCreate({ projectId: project.id, locked: true })}
          back={selection.back}
          openTask={openTask}
          openProjectTasks={openProjectTasks}
        />
      ) : (
        <ProjectCatalog state={state} actions={actions} selection={selection} />
      )}
    </div>
  )
}

const ProjectCatalog = ({
  state,
  actions,
  selection,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  selection: ReturnType<typeof useProjectCatalogSelection>
}) => {
  const { t } = useI18n()
  return (
    <>
      <PageHeading title="项目管理">
        <ProjectCreate actions={actions} created={selection.created} teams={state.teams} />
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      <section className="project-catalog" aria-label={t('项目列表')}>
        {state.projects.map((item) => (
          <ProjectCard
            key={item.id}
            project={item}
            state={state}
            open={() => selection.select(item.id)}
          />
        ))}
      </section>
      {!state.projects.length && (
        <section className="workspace-empty">
          <h2>{t('还没有项目')}</h2>
          <p>{t('关联本机Git仓库，开始第一项真实工作。')}</p>
        </section>
      )}
    </>
  )
}
