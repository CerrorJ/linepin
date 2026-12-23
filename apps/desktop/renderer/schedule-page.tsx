import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { EmptyState } from './empty-state'
import { PageHeading } from './page-heading'
import { useI18n } from './preferences'
import { ScheduleCreate } from './schedule-editor'
import { ScheduleItem } from './schedule-item'
import type { WorkspaceActions } from './use-workspace'
import './schedules.css'

interface PageContext {
  actions: WorkspaceActions
  openTask: (id: string) => void
}

/** 定时任务：到点后在同一段对话里自动执行一轮。 */
export const SchedulePage = ({ actions, openTask }: PageContext) => {
  const { t } = useI18n()
  const { state } = actions
  return (
    <div className="schedule-page">
      <PageHeading title="定时任务" description="到点自动执行，每一轮都接在同一段对话里。">
        {state && <ScheduleCreate state={state} actions={actions} />}
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {state ? (
        <ScheduleList state={state} actions={actions} openTask={openTask} />
      ) : (
        <p role="status">{t('正在读取内核状态…')}</p>
      )}
      <p className="field-note">
        {t('关闭窗口后照常执行。完全退出应用期间不执行，错过的时间不补跑。')}
      </p>
    </div>
  )
}

const ScheduleList = ({ state, actions, openTask }: PageContext & { state: WorkspaceSnapshot }) => {
  const { t } = useI18n()
  if (!state.schedules.length)
    return (
      <EmptyState
        icon="clock"
        title="还没有定时任务"
        description={
          state.projects.length
            ? '适合每天的巡检、每周的汇总，或者稍后再做的一件事。'
            : '先添加一个项目，再创建定时任务。'
        }
      />
    )
  return (
    <ul className="schedule-list" aria-label={t('定时任务')}>
      {[...state.schedules].reverse().map((schedule) => (
        <ScheduleItem
          key={schedule.id}
          schedule={schedule}
          state={state}
          actions={actions}
          openTask={openTask}
        />
      ))}
    </ul>
  )
}
