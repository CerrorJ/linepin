import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'
import { PageHeading } from './page-heading'
import { taskGroups } from './task-views'
import { TaskTable } from './task-table'
import { HumanPage } from './human-page'

/** 跨项目汇总需要所有者决定的事项：待验收、待回答、待确认与状态待确认的执行。 */
export const AttentionPage = ({
  actions,
  openTask,
}: {
  actions: WorkspaceActions
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const state = actions.state
  if (!state) return <p role="status">{t('正在读取内核状态…')}</p>
  const pending = taskGroups(state).pending
  const reviews = pending.filter(
    (task) =>
      !state.humanRequests.some(
        (request) => request.taskId === task.id && request.status === 'pending',
      ),
  )
  return (
    <section className="attention-page" aria-label={t('需要你处理')}>
      <PageHeading title="需要你处理" description="Agent 在等你决定的事项都在这里。" />
      {reviews.length > 0 && <TaskTable tasks={reviews} state={state} selectTask={openTask} />}
      {!pending.length && <p className="empty-state">{t('没有需要你处理的事项')}</p>}
      <HumanPage actions={actions} openTask={openTask} />
    </section>
  )
}
