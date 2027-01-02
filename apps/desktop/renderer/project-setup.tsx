import type { TaskEntry } from './navigation'
import { useLayoutEffect } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { directWorkspace, ownProjects } from './direct-workspace'
import { EmptyState } from './empty-state'
import { PageHeading } from './page-heading'
import { ProjectCreate } from './project-create'
import { ProjectCard } from './project-card'
import { ConversationPage } from './conversation-page'
import './project-catalog.css'

/**
 * 项目页只剩两种内容：打开的对话，或全部项目目录。项目下的对话列表由侧栏承担，
 * 打开项目即开始一次新对话（2026-12-16 用户确认去掉项目对话列表与看板）。
 */
export const ProjectSetup = ({
  state,
  actions,
  openTask,
  openSchedules,
  entry,
  openTaskCreate,
  setTaskContext,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
  openSchedules: () => void
  entry: TaskEntry
  openTaskCreate: (projectId: string) => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const task = state.tasks.find((item) => item.id === entry.taskId && !item.archivedAt)
  useLayoutEffect(() => {
    if (!task) setTaskContext({ projectId: '', taskId: '' })
  }, [task, setTaskContext])
  return (
    <div className="project-page">
      {task ? (
        <ConversationPage
          task={task}
          state={state}
          actions={actions}
          openTask={openTask}
          openSchedules={openSchedules}
          setTaskContext={setTaskContext}
          focus={entry.focus}
        />
      ) : (
        <ProjectCatalog state={state} actions={actions} open={openTaskCreate} />
      )}
    </div>
  )
}

const ProjectCatalog = ({
  state,
  actions,
  open,
}: {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  open: (projectId: string) => void
}) => {
  const { t } = useI18n()
  const projects = ownProjects(state)
  return (
    <>
      <PageHeading title="项目">
        <ProjectCreate actions={actions} created={open} teams={state.teams} />
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      <section className="project-catalog" aria-label={t('项目列表')}>
        {projects.map((item) => (
          <ProjectCard key={item.id} project={item} state={state} open={() => open(item.id)} />
        ))}
      </section>
      {!projects.length && (
        <EmptyState
          icon="folder"
          title="还没有项目"
          description="简单的任务不用建项目，可以直接开始对话。"
        >
          <button type="button" className="primary" onClick={() => open(directWorkspace)}>
            {t('直接开始对话')}
          </button>
          <GettingStarted />
        </EmptyState>
      )}
    </>
  )
}

const gettingStartedSteps = [
  [
    '需要时添加项目文件夹',
    '对话会在这个文件夹里执行。普通文件夹会直接修改原文件；Git 仓库能让每次执行在独立分支里进行并显示改动。',
  ],
  ['准备 CLI', '本机装好并登录 Claude Code 或 Codex，就可以在输入框里直接选用。'],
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
