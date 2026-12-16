import type { TaskEntry } from './navigation'
import { useEffect, useLayoutEffect, useState } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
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
  entry,
  initialProjectId = '',
  openTaskCreate,
  setTaskContext,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
  entry: TaskEntry
  initialProjectId?: string
  openTaskCreate: (projectId: string) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const selection = useProjectCatalogSelection(state.projects, initialProjectId)
  const project = state.projects.find((item) => item.id === selection.selected)
  const projectId = project?.id ?? ''
  const createdTaskId = useProjectCreationReceipt(entry, projectId)
  useLayoutEffect(() => {
    if (!projectId) setTaskContext({ projectId: '', taskId: '' })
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
          startTask={() => openTaskCreate(project.id)}
          back={selection.back}
          openTask={openTask}
          initialTaskId={
            project.id === initialProjectId && selection.initialTab === 'tasks' ? entry.taskId : ''
          }
          createdTaskId={createdTaskId}
          setTaskContext={setTaskContext}
        />
      ) : (
        <ProjectCatalog state={state} actions={actions} selection={selection} />
      )}
    </div>
  )
}

// 回执只用于当前项目的一次打开，返回目录再进入时仍从项目页开始。
const useProjectCreationReceipt = (entry: TaskEntry, projectId: string) => {
  const [seen, setSeen] = useState('')
  const receipt = entry.created?.projectId === projectId ? entry.created.id : undefined
  const next = receipt !== seen ? receipt : undefined
  useEffect(() => {
    if (next) setSeen(next)
  }, [next])
  return next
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
      <PageHeading title="项目">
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
          <p>{t('添加一个本机文件夹，开始组织项目工作。')}</p>
          <GettingStarted />
        </section>
      )}
    </>
  )
}

const gettingStartedSteps = [
  [
    '添加项目文件夹',
    '普通文件夹会直接在文件夹里执行；Git 仓库能让每次执行在独立分支里进行并显示改动。',
  ],
  ['准备执行者', '本机装好 Claude Code 或 Codex，就会自动出现在成员里，可以直接使用。'],
  ['发送第一条消息', '写下想做的事，回车即开始执行，完成后在对话里查看改动。'],
] as const

/** 新人路径：三步说明首次产出前要做的事，不替代实际创建流程。 */
const GettingStarted = () => {
  const { t } = useI18n()
  return (
    <ol className="getting-started" aria-label={t('开始使用')}>
      {gettingStartedSteps.map(([title, detail]) => (
        <li key={title}>
          <strong>{t(title)}</strong>
          <span>{t(detail)}</span>
        </li>
      ))}
    </ol>
  )
}
