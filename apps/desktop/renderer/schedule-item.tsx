import { useState } from 'react'
import type { Schedule, ScheduleRun, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { projectLabel } from './direct-workspace'
import { cliDisplayName } from './default-executors'
import { Menu, type MenuItem } from './menu'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { ScheduleDelete } from './schedule-delete'
import { ScheduleEdit } from './schedule-editor'
import { dateTimeText, ruleText } from './schedule-timing'
import { scheduleRunCode, scheduleRunText, scheduleState } from './schedule-status'
import type { WorkspaceActions } from './use-workspace'

interface ItemContext {
  schedule: Schedule
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  openTask: (id: string) => void
}

export const ScheduleItem = ({ schedule, state, actions, openTask }: ItemContext) => {
  const { t, language } = useI18n()
  const [dialog, setDialog] = useState<'edit' | 'delete'>()
  const runs = state.scheduleRuns.filter((run) => run.scheduleId === schedule.id)
  const status = scheduleState(schedule, runs)
  // 对话被移除后仍有记录，但没有可打开的页面。
  const task = state.tasks.find((item) => item.id === schedule.taskId && !item.archivedAt)
  const closed = () => setDialog(undefined)
  return (
    <li className="schedule-item" data-schedule-id={schedule.id}>
      <header>
        <strong>{schedule.title}</strong>
        <span className="badge" data-tone={status.tone}>
          {t(status.label)}
        </span>
        <Menu
          label={`${t('定时任务操作')} · ${schedule.title}`}
          items={menuItems({ schedule, actions, running: status.running, open: setDialog }).map(
            (item) => ({ ...item, label: t(item.label) }),
          )}
        />
      </header>
      <p className="schedule-summary">
        <span>{ruleText(schedule.rule, t, language)}</span>
        <span>
          {projectLabel(
            state.projects.find((item) => item.id === schedule.projectId),
            t,
          )}
        </span>
        <span>{executorName(state, schedule)}</span>
      </p>
      <NextRun schedule={schedule} />
      <SourceConversation schedule={schedule} state={state} openTask={openTask} />
      <RecentRuns runs={runs} />
      {task && (
        <button type="button" className="quiet" onClick={() => openTask(task.id)}>
          {t('查看对话')}
        </button>
      )}
      {dialog === 'edit' && (
        <ScheduleEdit schedule={schedule} state={state} actions={actions} closed={closed} />
      )}
      {dialog === 'delete' && (
        <ScheduleDelete schedule={schedule} actions={actions} closed={closed} />
      )}
    </li>
  )
}

/** 在对话里创建的计划可以回到当时的对话；对话已移除时不显示。 */
const SourceConversation = ({
  schedule,
  state,
  openTask,
}: Pick<ItemContext, 'schedule' | 'state' | 'openTask'>) => {
  const { t } = useI18n()
  const source = state.tasks.find((item) => item.id === schedule.sourceTaskId && !item.archivedAt)
  if (!source) return null
  return (
    <p className="schedule-source">
      <span>{t('创建自对话')}</span>
      <button type="button" className="link-button" onClick={() => openTask(source.id)}>
        {source.title}
      </button>
    </p>
  )
}

const menuItems = (input: {
  schedule: Schedule
  actions: WorkspaceActions
  running: boolean
  open: (dialog: 'edit' | 'delete') => void
}): MenuItem[] => {
  const { schedule, actions, running, open } = input
  const { id, version, status } = schedule
  const paused = status === 'paused'
  const items: MenuItem[] = [
    {
      label: '立即执行一次',
      icon: 'refresh',
      disabled: running || actions.busy,
      select: () => void actions.execute({ type: 'schedule.run', id }),
    },
    { label: '编辑', icon: 'edit', select: () => open('edit') },
  ]
  if (status !== 'completed')
    items.push({
      label: paused ? '恢复' : '暂停',
      icon: paused ? 'clock' : 'stop',
      disabled: actions.busy,
      select: () =>
        void actions.execute({
          type: 'schedule.setStatus',
          id,
          expectedVersion: version,
          status: paused ? 'active' : 'paused',
        }),
    })
  items.push({ label: '删除', icon: 'trash', danger: true, select: () => open('delete') })
  return items
}

const executorName = (state: WorkspaceSnapshot, { target, engine }: Schedule): string => {
  const cli = engine ? cliDisplayName[engine.cli] : ''
  if (target.type === 'team') {
    const team = latestVersions(state.teams).find((item) => item.id === target.teamId)
    return [team?.name, cli].filter(Boolean).join(' · ')
  }
  const role = latestVersions(state.roles).find((item) => item.id === target.roleId)
  return [role?.builtin ? '' : role?.name, cli].filter(Boolean).join(' · ')
}

const NextRun = ({ schedule }: { schedule: Schedule }) => {
  const { t, language } = useI18n()
  if (!schedule.nextRunAt) return null
  return (
    <p className="schedule-next">
      {t('下次执行')} {dateTimeText(schedule.nextRunAt, language)}
    </p>
  )
}

/** 最近一次直接显示，失败或跳过时说明原因；更早的记录折叠。 */
const RecentRuns = ({ runs }: { runs: ScheduleRun[] }) => {
  const { t } = useI18n()
  const [latest, ...earlier] = runs
  if (!latest) return null
  return (
    <div className="schedule-runs">
      <RunLine run={latest} />
      {earlier.length > 0 && (
        <details>
          <summary>{t('更早的执行')}</summary>
          {earlier.map((run) => (
            <RunLine key={run.id} run={run} />
          ))}
        </details>
      )}
    </div>
  )
}

const RunLine = ({ run }: { run: ScheduleRun }) => {
  const { t, language } = useI18n()
  const reason = scheduleRunCode(run)
  return (
    <p data-status={run.status}>
      <span>{dateTimeText(run.scheduledFor, language)}</span>
      <span>{t(scheduleRunText[run.status])}</span>
      {reason && <span>{t(reason)}</span>}
    </p>
  )
}
