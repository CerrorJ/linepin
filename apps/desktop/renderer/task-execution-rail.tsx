import type { RoleVersion, Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { RunActivity } from './run-activity'
import { latestTaskRun, taskStatusText } from './task-display'
import { TeamActivity } from './team-activity'
import { TeamHandoffs } from './team-handoffs'
import { isAutonomousTeam } from './team-progress'
import { runDelivery, taskRuns } from './task-run-history'
import { DeliveryReview } from './delivery-review'
import { RunHistory } from './run-snapshot'
import { cliNames } from './cli-identity'
import { RoleAvatar } from './avatar'
import { runWorkspaceMode } from './run-workspace-mode'

interface ExecutionRailProps {
  id: string
  actions: WorkspaceActions
  task: Task
  state: WorkspaceSnapshot
  selectTask: (id: string) => void
}

export const TaskExecutionRail = ({ id, task, state, selectTask, actions }: ExecutionRailProps) => {
  const { t } = useI18n()
  const scope = task.parentTaskId ?? task.id
  const children = state.tasks.filter((item) => item.parentTaskId === scope)
  const members = children.length ? children : [task]
  const runs = members.map((item) => latestTaskRun(state.runs, item.id))
  const run = latestTaskRun(state.runs, task.id)
  return (
    <section id={id} className="task-execution-rail" aria-label={t('任务现场')}>
      {isAutonomousTeam(task) ? (
        <TeamHandoffs task={task} state={state} openTask={selectTask} />
      ) : (
        <ExecutionMembers task={task} members={members} state={state} selectTask={selectTask} />
      )}
      {children.length > 0 && !task.parentTaskId && (
        <TeamActivity
          state={state}
          runs={runs.filter((item) => item !== undefined)}
          taskId={task.id}
          openTask={selectTask}
        />
      )}
      {run && <RunActivity key={run.id} runId={run.id} cursor={state.cursor} />}
      <ExecutionEvidence task={task} run={run} state={state} actions={actions} />
      <RunHistory task={task} runs={taskRuns(state, task.id)} state={state} actions={actions} />
      <ExecutionEnvironment run={run} />
    </section>
  )
}

const ExecutionMembers = ({
  task,
  members,
  state,
  selectTask,
}: Pick<ExecutionRailProps, 'task' | 'state' | 'selectTask'> & { members: Task[] }) => {
  const { t } = useI18n()
  const roles = latestVersions(state.roles)
  return (
    <>
      <h3>{t('执行成员')}</h3>
      <ul className="execution-members">
        {members.map((item) => {
          const run = latestTaskRun(state.runs, item.id)
          return (
            <li key={item.id}>
              <ExecutionMember
                item={item}
                run={run}
                role={run?.roleSnapshot ?? roles.find((entry) => entry.id === item.roleId)}
                open={item.id === task.id ? undefined : () => selectTask(item.id)}
              />
            </li>
          )
        })}
      </ul>
    </>
  )
}

/** 实际执行过的以快照为准，其次是对话选定的 CLI，最后才是角色默认值。 */
const memberCli = (item: Task, run: Run | undefined, role: RoleVersion | undefined) =>
  run?.roleSnapshot.cli ?? item.engine?.cli ?? role?.cli

const ExecutionMember = ({
  item,
  run,
  role,
  open,
}: {
  item: Task
  run: Run | undefined
  role: RoleVersion | undefined
  open: (() => void) | undefined
}) => {
  const { t } = useI18n()
  const cli = role?.builtin ? undefined : memberCli(item, run, role)
  const content = (
    <>
      <RoleAvatar role={role} />
      <strong>{role?.name ?? t('未分配角色')}</strong>
      <span>
        {cli && `${cliNames[cli]} · `}
        {t(taskStatusText(item, run))}
      </span>
      {open && <small>{item.title}</small>}
      {run?.waitingReason === 'dependency_acceptance' && <small>{t('等待上游验收')}</small>}
    </>
  )
  return open ? (
    <button type="button" className="surface-button execution-member" onClick={open}>
      {content}
    </button>
  ) : (
    <div className="execution-member">{content}</div>
  )
}

const runBranch = (run: Run | undefined, t: (text: string) => string) => {
  if (run && runWorkspaceMode(run) === 'shared') return t('直接在项目文件夹执行')
  return run?.executionBranch || t('待准备')
}

/** 分支与目录只在排查时需要，默认折叠。 */
const ExecutionEnvironment = ({ run }: { run: Run | undefined }) => {
  const { t } = useI18n()
  return (
    <details className="rail-technical">
      <summary>{t('技术详情')}</summary>
      <dl>
        <div>
          <dt>{t('模型')}</dt>
          <dd>{run?.roleSnapshot.model || t('CLI 默认模型')}</dd>
        </div>
        <div>
          <dt>{t('分支')}</dt>
          <dd>{runBranch(run, t)}</dd>
        </div>
        <div>
          <dt>{t('工作目录')}</dt>
          <dd>{run?.workDirectory || t('待准备')}</dd>
        </div>
      </dl>
    </details>
  )
}

/** 最新交付在弹窗里看产物与验收记录；历次执行各自的交付从执行快照进入。 */
const ExecutionEvidence = ({
  task,
  run,
  state,
  actions,
}: {
  task: Task
  run: Run | undefined
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const delivery = run ? runDelivery(state, run.id) : undefined
  return (
    <section className="task-environment">
      <h3>{t('交付证据')}</h3>
      {run && delivery ? (
        <DeliveryReview task={task} run={run} state={state} actions={actions} />
      ) : (
        <p className="muted">{t('执行完成后会在这里显示交付。')}</p>
      )}
    </section>
  )
}
