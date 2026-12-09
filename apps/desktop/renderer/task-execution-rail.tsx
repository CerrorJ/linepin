import type { Run, Task, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { RunActivity } from './run-activity'
import { latestTaskRun, taskStatusText } from './task-display'
import { TeamActivity } from './team-activity'
import { CliIdentity } from './cli-identity'

interface ExecutionRailProps {
  task: Task
  state: WorkspaceSnapshot
  selectTask: (id: string) => void
}

export const TaskExecutionRail = ({ task, state, selectTask }: ExecutionRailProps) => {
  const { t } = useI18n()
  const scope = task.parentTaskId ?? task.id
  const children = state.tasks.filter((item) => item.parentTaskId === scope)
  const members = children.length ? children : [task]
  const roles = latestVersions(state.roles)
  const runs = members.map((item) => latestTaskRun(state.runs, item.id))
  const run = latestTaskRun(state.runs, task.id)
  return (
    <section className="task-execution-rail" aria-label={t('任务现场')}>
      <h3>{t('执行成员')}</h3>
      <ul className="execution-members">
        {members.map((item, index) => {
          const latest = runs[index]
          const role = latest?.roleSnapshot ?? roles.find((entry) => entry.id === item.roleId)
          return (
            <li key={item.id}>
              <ExecutionMember
                item={item}
                run={latest}
                role={role}
                open={item.id === task.id ? undefined : () => selectTask(item.id)}
              />
            </li>
          )
        })}
      </ul>
      {run && <RunActivity key={run.id} runId={run.id} cursor={state.cursor} />}
      {children.length > 0 && !task.parentTaskId && (
        <TeamActivity
          state={state}
          runs={runs.filter((item) => item !== undefined)}
          taskId={task.id}
          openTask={selectTask}
        />
      )}
    </section>
  )
}

const ExecutionMember = ({
  item,
  run,
  role,
  open,
}: {
  item: Task
  run: Run | undefined
  role: Run['roleSnapshot'] | undefined
  open: (() => void) | undefined
}) => {
  const { t } = useI18n()
  const content = (
    <>
      <strong>{role?.name ?? t('未分配角色')}</strong>
      {role && (
        <span>
          <CliIdentity cli={role.cli} /> · {role.model || t('CLI 默认模型')}
        </span>
      )}
      <small>
        {item.title} · {t(taskStatusText(item, run))}
      </small>
      {run?.waitingReason === 'dependency_acceptance' && <small>{t('等待上游验收')}</small>}
    </>
  )
  return open ? (
    <button type="button" onClick={open}>
      {content}
    </button>
  ) : (
    <div>{content}</div>
  )
}
