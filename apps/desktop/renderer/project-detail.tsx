import { useEffect, useRef } from 'react'
import type { Project, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { PageHeading } from './page-heading'
import { ProjectRepository } from './project-repository'
import { ProjectSettings } from './project-settings'
import { ProjectTeam } from './project-team'
import { TaskCreate } from './task-create'
import { TaskTable } from './task-table'
import { latestVersions } from './object-versions'
import { runLabel } from './task-status'

interface Context {
  project: Project
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  back: () => void
  openTask: (id: string) => void
  openProjectTasks: (id: string) => void
}

export const ProjectDetail = ({
  project,
  state,
  actions,
  back,
  openTask,
  openProjectTasks,
}: Context) => {
  const { t } = useI18n()
  return (
    <section className="project-detail" aria-label={project.name}>
      <button className="project-back" onClick={back}>
        {t('返回项目列表')}
      </button>
      <ProjectHeading project={project} state={state} actions={actions} openTask={openTask} />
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
      <ProjectTasks
        project={project}
        state={state}
        openTask={openTask}
        openProjectTasks={openProjectTasks}
      />
      <ProjectExecutions project={project} state={state} />
    </section>
  )
}

const ProjectHeading = ({
  project,
  state,
  actions,
  openTask,
}: Pick<Context, 'project' | 'state' | 'actions' | 'openTask'>) => {
  const { t } = useI18n()
  const heading = useRef<HTMLDivElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [])
  return (
    <div ref={heading} tabIndex={-1}>
      <PageHeading
        title={project.name}
        literalTitle
        description={project.description || t('每次执行使用独立分支与工作目录。')}
        literalDescription
      >
        <div className="project-heading-actions">
          <ProjectSettings
            project={project}
            teams={latestVersions(state.teams)}
            actions={actions}
          />
          <TaskCreate
            projects={[project]}
            roles={latestVersions(state.roles)}
            actions={actions}
            onCreated={openTask}
            trigger="新建项目任务"
          />
        </div>
      </PageHeading>
    </div>
  )
}

const ProjectTasks = ({
  project,
  state,
  openTask,
  openProjectTasks,
}: Pick<Context, 'project' | 'state' | 'openTask' | 'openProjectTasks'>) => {
  const { t } = useI18n()
  const tasks = state.tasks.filter(
    (task) => task.projectId === project.id && task.purpose !== 'role_trial',
  )
  return (
    <>
      <div className="project-section-heading">
        <h2>
          {t('项目任务')} <span className="badge">{tasks.length}</span>
        </h2>
        <button onClick={() => openProjectTasks(project.id)}>
          {t('查看项目任务')} <span aria-hidden="true">→</span>
        </button>
      </div>
      <TaskTable tasks={tasks} state={state} selectTask={openTask} />
    </>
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
                    <code>{run.executionBranch}</code>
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
