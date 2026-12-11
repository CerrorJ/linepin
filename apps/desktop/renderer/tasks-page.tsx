import type { Project, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import type { TaskBrowser } from './use-task-browser'
import { TeamTaskCreate } from './team-task-create'
import { TaskWorkspace } from './task-workspace'
import { useI18n } from './preferences'
import { HumanPage } from './human-page'

export const TasksPage = ({
  actions,
  browser,
  project,
  state,
  showingTask,
}: {
  actions: WorkspaceActions
  browser: TaskBrowser
  project: Project
  state: WorkspaceSnapshot
  showingTask: boolean
}) => (
  <>
    <TaskPageFeedback actions={actions} />
    {!showingTask && state.teams.length > 0 && (
      <div className="project-team-actions">
        <TeamTaskCreate
          state={state}
          project={project}
          actions={actions}
          onCreated={browser.created}
        />
      </div>
    )}
    <TaskWorkspace state={state} actions={actions} browser={browser} projectId={project.id} />
    {browser.view === 'pending' && !showingTask && (
      <HumanPage actions={actions} projectId={project.id} />
    )}
  </>
)

const TaskPageFeedback = ({ actions }: { actions: WorkspaceActions }) => {
  const { t } = useI18n()
  if (!actions.error && actions.snapshotAvailable) return null
  return (
    <div className="task-page-feedback">
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {!actions.snapshotAvailable && (
        <button type="button" disabled={actions.busy} onClick={() => void actions.refresh()}>
          {t('刷新状态')}
        </button>
      )}
    </div>
  )
}
