import type { CliCheckInput, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { CliRuntimeDetail } from './cli-runtime-detail'
import { useCliCheck } from './use-cli-check'
import './cli-runtime-detail.css'

const engines = ['claude', 'codex'] as const

/** 设置中的执行环境：每个CLI的在途执行、版本/登录检查与用量，原底部状态栏的详情移到这里。 */
export const ExecutionEnvironment = ({
  state,
  snapshotAvailable,
  openTask,
}: {
  state: WorkspaceSnapshot | undefined
  snapshotAvailable: boolean
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  if (!state) return <p role="status">{t('内核状态待刷新')}</p>
  return (
    <section className="execution-environment" aria-label={t('执行环境')}>
      <h2>{t('执行环境')}</h2>
      <p className="muted">{t('检查本机 CLI 的版本、登录与用量，查看正在执行的任务。')}</p>
      {engines.map((cli) => (
        <EngineCard
          key={cli}
          cli={cli}
          state={state}
          snapshotAvailable={snapshotAvailable}
          openTask={openTask}
        />
      ))}
    </section>
  )
}

const EngineCard = ({
  cli,
  state,
  snapshotAvailable,
  openTask,
}: {
  cli: CliCheckInput['cli']
  state: WorkspaceSnapshot
  snapshotAvailable: boolean
  openTask: (id: string) => void
}) => {
  const checks = useCliCheck(cli)
  const runs = state.runs.filter((run) => run.roleSnapshot.cli === cli)
  return (
    <article className="execution-engine" data-cli={cli}>
      <CliRuntimeDetail
        cli={cli}
        runs={runs}
        state={state}
        snapshotAvailable={snapshotAvailable}
        checks={checks}
        openTask={openTask}
      />
    </article>
  )
}
