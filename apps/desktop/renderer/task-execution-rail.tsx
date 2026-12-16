import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { RunActivity } from './run-activity'
import { latestTaskRun, taskStatusText } from './task-display'
import { TeamActivity } from './team-activity'
import { runDelivery } from './task-run-history'
import { CliIdentity } from './cli-identity'

interface ExecutionRailProps {
  id: string
  openDelivery: () => void
  task: Task
  state: WorkspaceSnapshot
  selectTask: (id: string) => void
}

export const TaskExecutionRail = ({
  id,
  task,
  state,
  selectTask,
  openDelivery,
}: ExecutionRailProps) => {
  const { t } = useI18n()
  const scope = task.parentTaskId ?? task.id
  const children = state.tasks.filter((item) => item.parentTaskId === scope)
  const members = children.length ? children : [task]
  const roles = latestVersions(state.roles)
  const runs = members.map((item) => latestTaskRun(state.runs, item.id))
  const run = latestTaskRun(state.runs, task.id)
  return (
    <section id={id} className="task-execution-rail" aria-label={t('任务现场')}>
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
      {children.length > 0 && !task.parentTaskId && (
        <TeamActivity
          state={state}
          runs={runs.filter((item) => item !== undefined)}
          taskId={task.id}
          openTask={selectTask}
        />
      )}
      <ExecutionEnvironment run={run} />
      {run && <RunActivity key={run.id} runId={run.id} cursor={state.cursor} />}
      <ExecutionEvidence run={run} state={state} open={openDelivery} />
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

const runBranch = (run: Run | undefined, t: (text: string) => string) => {
  if (run?.workspaceMode === 'shared') return t('直接在项目文件夹执行')
  return run?.executionBranch || t('待准备')
}

const ExecutionEnvironment = ({ run }: { run: Run | undefined }) => {
  const { t } = useI18n()
  return (
    <section className="task-environment">
      <h3>{t('执行环境')}</h3>
      <dl>
        <div>
          <dt>{t('分支')}</dt>
          <dd title={run?.executionBranch}>{runBranch(run, t)}</dd>
        </div>
        <div>
          <dt>{t('工作目录')}</dt>
          <dd title={run?.workDirectory}>{run?.workDirectory || t('待准备')}</dd>
        </div>
      </dl>
    </section>
  )
}

const ExecutionEvidence = ({
  run,
  state,
  open,
}: {
  run: Run | undefined
  state: WorkspaceSnapshot
  open: () => void
}) => {
  const { t } = useI18n()
  const delivery = run ? runDelivery(state, run.id) : undefined
  return (
    <section className="task-environment">
      <h3>{t('交付证据')}</h3>
      {delivery ? (
        <button type="button" onClick={open}>
          {t('交付 v')}
          {delivery.version}
        </button>
      ) : (
        <p className="muted">{t('执行完成后会在这里显示交付。')}</p>
      )}
    </section>
  )
}
