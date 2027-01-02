import { useEffect } from 'react'
import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import type { RunFocus } from './navigation'
import { TaskDetail } from './task-detail'

/**
 * 一次对话的页面。侧栏就是对话列表（按状态圆点区分），因此这里不再有“返回列表”；
 * 切换对话、新建对话都从侧栏进入。团队子任务之间的跳转仍走同一路由。
 */
export const ConversationPage = ({
  task,
  state,
  actions,
  openTask,
  openSchedules,
  setTaskContext,
  focus,
}: {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
  openSchedules: () => void
  setTaskContext: (context: { projectId: string; taskId: string }) => void
  focus: RunFocus | undefined
}) => {
  useEffect(
    () => setTaskContext({ projectId: task.projectId, taskId: task.id }),
    [task.projectId, task.id, setTaskContext],
  )
  const { t } = useI18n()
  // 这两个类名是对话页版式的挂钩：task-workspace-detail.css 据此切换整个工作区布局，不能单独改名。
  return (
    <>
      <ConversationFeedback actions={actions} />
      <aside className="task-drawer selected-task-workspace" aria-label={t('任务详情')}>
        <TaskDetail
          key={task.id}
          task={task}
          state={state}
          actions={actions}
          selectTask={openTask}
          openSchedules={openSchedules}
          focus={focus}
          back={null}
        />
      </aside>
    </>
  )
}

const ConversationFeedback = ({ actions }: { actions: WorkspaceActions }) => {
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
