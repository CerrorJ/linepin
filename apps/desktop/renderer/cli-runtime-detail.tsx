import type {
  Activity,
  CliCheckInput,
  Run,
  Task,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { CliIdentity } from './cli-identity'
import { useI18n } from './preferences'
import { CliAccountUsage } from './cli-account-usage'
import { CliCheckFields } from './role-environment'
import type { useCliCheck } from './use-cli-check'
import { runLabel } from './task-status'

const inFlight = new Set<Run['status']>([
  'queued',
  'preparing',
  'running',
  'waiting_input',
  'waiting_approval',
  'stopping',
])

export interface CliRuntimeContext {
  cli: CliCheckInput['cli']
  runs: Run[]
  state: WorkspaceSnapshot
  snapshotAvailable: boolean
  checks: ReturnType<typeof useCliCheck>
  openTask: (id: string) => void
}

export const CliRuntimeDetail = ({
  cli,
  runs,
  state,
  snapshotAvailable,
  checks,
  openTask,
}: CliRuntimeContext) => {
  const { t } = useI18n()
  const available = runs
    .filter((run) => inFlight.has(run.status) || run.processState === 'uncertain')
    .reverse()
  const taskById = new Map(state.tasks.map((task) => [task.id, task]))
  const recentActivity = new Map(state.logs.map((item) => [item.runId, item]))
  return (
    <div className="cli-runtime-detail">
      <h3>
        <CliIdentity cli={cli} />
      </h3>
      <section aria-label={t('在途执行')}>
        <h4>{t('在途执行')}</h4>
        {!snapshotAvailable && <p role="status">{t('内核状态待刷新')}</p>}
        {available.length ? (
          <ul className="cli-runtime-runs">
            {available.map((run) => (
              <CliRunRow
                key={run.id}
                run={run}
                task={taskById.get(run.taskId)}
                activity={recentActivity.get(run.id)}
                openTask={openTask}
              />
            ))}
          </ul>
        ) : snapshotAvailable ? (
          <p className="muted">{t('当前没有在途执行')}</p>
        ) : null}
      </section>
      {/* Claude CLI 不主动提供额度，只有 Codex 能按需读取账户额度。 */}
      {cli === 'codex' && <CliAccountUsage checks={checks} />}
      <section aria-label={t('CLI分项检查')}>
        <h4>{t('CLI分项检查')}</h4>
        <p className="muted">{t('登录检查使用此 CLI 的默认账户。')}</p>
        <CliCheckFields checks={checks} />
      </section>
    </div>
  )
}

const CliRunRow = ({
  run,
  task,
  activity,
  openTask,
}: {
  run: Run
  task: Task | undefined
  activity: Activity | undefined
  openTask: (id: string) => void
}) => {
  const { t, language } = useI18n()
  return (
    <li>
      <div>
        <strong>{task?.title ?? run.id.slice(0, 8)}</strong>
        <p>
          {run.roleSnapshot.name} · {run.roleSnapshot.model || t('CLI 默认模型')}
        </p>
        {activity && (
          <p>
            <time dateTime={activity.occurredAt}>
              {new Date(activity.occurredAt).toLocaleTimeString(language)}
            </time>{' '}
            {activity.label}
          </p>
        )}
      </div>
      <span>{t(runLabel(run))}</span>
      {task && task.purpose !== 'role_trial' && (
        <button type="button" onClick={() => openTask(task.id)}>
          {t('打开任务')}
        </button>
      )}
    </li>
  )
}
