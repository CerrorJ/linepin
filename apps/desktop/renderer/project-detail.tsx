import { useEffect, useRef, useState } from 'react'
import type { Project, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { PageHeading } from './page-heading'
import { ProjectRepository } from './project-repository'
import { ProjectSettings } from './project-settings'
import { ProjectTeam } from './project-team'
import { CreationMark } from './creation-mark'
import { RequirementSetup } from './requirement-setup'
import { TasksPage } from './tasks-page'
import { useTaskBrowser } from './use-task-browser'
import { latestVersions } from './object-versions'
import { runLabel } from './task-status'

const projectTabs = { tasks: '项目对话', requirements: '需求', overview: '概览' } as const
type ProjectTab = keyof typeof projectTabs

interface Context {
  project: Project
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  back: () => void
  initialTab: ProjectTab
  startTask: () => void
  openTask: (id: string) => void
  initialTaskId: string
  createdTaskId: string | undefined
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}

export const ProjectDetail = (context: Context) => {
  const {
    project,
    state,
    actions,
    openTask,
    initialTab,
    initialTaskId,
    createdTaskId,
    setTaskContext,
  } = context
  const [tab, selectTab] = useState(initialTab)
  const browser = useTaskBrowser(initialTaskId, createdTaskId)
  const selection = state.tasks.find(
    (task) => task.id === browser.selected && task.projectId === project.id,
  )
  const taskId = tab === 'tasks' ? (selection?.id ?? '') : ''
  useEffect(() => {
    if (createdTaskId) selectTab('tasks')
  }, [createdTaskId])
  useEffect(
    () => setTaskContext({ projectId: project.id, taskId }),
    [project.id, taskId, setTaskContext],
  )
  return (
    <section className="project-detail" aria-label={project.name}>
      <ProjectNavigation
        context={context}
        tab={tab}
        selectTab={selectTab}
        hidden={Boolean(taskId)}
      />
      {tab === 'tasks' && (
        <TasksPage
          actions={actions}
          browser={browser}
          project={project}
          state={state}
          showingTask={Boolean(taskId)}
        />
      )}
      {tab === 'requirements' && (
        <RequirementSetup actions={actions} project={project} openTask={openTask} />
      )}
      {tab === 'overview' && (
        <ProjectOverview project={project} state={state} actions={actions} openTask={openTask} />
      )}
    </section>
  )
}

const ProjectNavigation = ({
  context,
  tab,
  selectTab,
  hidden,
}: {
  context: Context
  tab: ProjectTab
  selectTab: (value: ProjectTab) => void
  hidden: boolean
}) => {
  const { t } = useI18n()
  return (
    <div hidden={hidden}>
      <button className="project-back" onClick={context.back}>
        {t('返回项目列表')}
      </button>
      <ProjectHeading {...context} focus={!hidden} />
      <div className="project-tabs" role="group" aria-label={t('项目视图')}>
        {Object.entries(projectTabs).map(([id, label]) => (
          <button key={id} aria-pressed={id === tab} onClick={() => selectTab(id as ProjectTab)}>
            {t(label)}
          </button>
        ))}
      </div>
    </div>
  )
}

const ProjectOverview = ({
  project,
  state,
  actions,
  openTask,
}: Pick<Context, 'project' | 'state' | 'actions' | 'openTask'>) => {
  const { t } = useI18n()
  return (
    <>
      {project.goal && (
        <section className="project-goal" aria-label={t('项目目标')}>
          <h2>{t('项目目标')}</h2>
          <p>{project.goal}</p>
        </section>
      )}
      <div className="project-context-grid">
        <ProjectRepository project={project} />
        <ProjectTeam project={project} state={state} actions={actions} openTask={openTask} />
      </div>
      <ProjectExecutions project={project} state={state} />
    </>
  )
}

const ProjectHeading = ({
  project,
  state,
  actions,
  startTask,
  focus,
}: Pick<Context, 'project' | 'state' | 'actions' | 'startTask'> & { focus: boolean }) => {
  const { t } = useI18n()
  const heading = useRef<HTMLDivElement>(null)
  const focusOnMount = useRef(focus)
  useEffect(() => {
    if (focusOnMount.current) heading.current?.focus()
  }, [])
  return (
    <div ref={heading} tabIndex={-1}>
      <PageHeading
        title={project.name}
        literalTitle
        description={project.description ?? ''}
        literalDescription
      >
        <div className="project-heading-actions">
          <ProjectSettings
            project={project}
            teams={latestVersions(state.teams)}
            actions={actions}
          />
          <button type="button" className="primary" onClick={startTask}>
            <CreationMark />
            {t('新建对话')}
          </button>
        </div>
      </PageHeading>
    </div>
  )
}

const ProjectExecutions = ({ project, state }: Pick<Context, 'project' | 'state'>) => {
  const { t } = useI18n()
  const runs = state.runs.filter(
    (run) => run.projectId === project.id && run.purpose !== 'role_trial',
  )
  return (
    <section className="project-executions" aria-label={t('项目执行目录')}>
      <div className="project-section-heading">
        <h2>{t('执行分支与目录')}</h2>
        <span className="badge">{runs.length}</span>
      </div>
      {!runs.length ? (
        <p className="empty-state">{t('尚无业务执行记录')}</p>
      ) : (
        <div className="task-table-scroll">
          <table className="task-table">
            <thead>
              <tr>
                {['执行记录', '执行分支', '执行工作目录', '状态'].map((title) => (
                  <th key={title}>{t(title)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...runs].reverse().map((run) => (
                <tr key={run.id}>
                  <td>
                    <code>{run.id.slice(0, 8)}</code>
                    <small>{state.tasks.find((task) => task.id === run.taskId)?.title}</small>
                  </td>
                  <td>
                    <code>{run.executionBranch || '—'}</code>
                  </td>
                  <td>
                    <code>{run.workDirectory}</code>
                  </td>
                  <td>{t(runLabel(run))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
