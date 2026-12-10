import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { useEffect } from 'react'
import { PageHeading } from './page-heading'
import { TeamTaskCreate } from './team-task-create'
import { TaskWorkspace } from './task-workspace'
import { HumanPage } from './human-page'
import { useTaskBrowser, type TaskBrowser } from './use-task-browser'
import type { TaskEntry } from './navigation'

export const TasksPage = ({
  actions,
  taskEntry,
  setTaskContext,
}: {
  actions: WorkspaceActions
  taskEntry: TaskEntry
  setTaskContext: (context: { projectId: string; taskId: string }) => void
}) => {
  const { t } = useI18n()
  const browser = useTaskBrowser(taskEntry)
  const selected = actions.state?.tasks.find((task) => task.id === browser.selected)
  const projectId = selected?.projectId ?? browser.project
  const taskId = selected?.id ?? ''
  useEffect(() => {
    setTaskContext({ projectId, taskId })
  }, [projectId, taskId, setTaskContext])
  return (
    <>
      <div hidden={Boolean(selected)} className="task-list-heading">
        <PageHeading title="任务">
          {actions.state && actions.state.teams.length > 0 && (
            <TeamTaskCreate state={actions.state} actions={actions} onCreated={browser.created} />
          )}
          {!actions.snapshotAvailable && (
            <button disabled={actions.busy} onClick={() => void actions.refresh()}>
              {t('刷新状态')}
            </button>
          )}
        </PageHeading>
      </div>
      <TaskListContent actions={actions} browser={browser} />
    </>
  )
}

const TaskListContent = ({
  actions,
  browser,
}: {
  actions: WorkspaceActions
  browser: TaskBrowser
}) => {
  const { t } = useI18n()
  const state = actions.state
  return (
    <>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {!state ? (
        <p role="status">{t('正在读取内核状态…')}</p>
      ) : (
        <>
          <TaskWorkspace state={state} actions={actions} browser={browser} />
          {browser.view === 'pending' && state.humanRequests.length > 0 && (
            <section className="human-panel" hidden={!!browser.selected}>
              <HumanPage actions={actions} />
            </section>
          )}
        </>
      )}
    </>
  )
}
