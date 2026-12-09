import type { WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { CliIdentity } from './cli-identity'

const engines = ['claude', 'codex'] as const

/** 这里只显示内核已报送的运行状态。登录与供应商额度不从执行数推断。 */
export const CliStatusBar = ({ state }: { state: WorkspaceSnapshot | undefined }) => {
  const { t } = useI18n()
  const running = state?.runs.filter(
    (run) => run.status === 'running' && run.processState === 'active',
  )
  return (
    <footer className="cli-status-bar" aria-label={t('CLI 状态')}>
      <span>{t('CLI 状态')}</span>
      {running ? (
        engines.map((id) => {
          const active = running.filter((run) => run.roleSnapshot.cli === id).length
          return (
            <span className="cli-status-item" key={id}>
              <i className={active ? 'cli-running-dot' : 'cli-idle-dot'} aria-hidden="true" />
              <strong>
                <CliIdentity cli={id} />
              </strong>
              <small>
                {active} {t('项执行中')}
              </small>
            </span>
          )
        })
      ) : (
        <small>{t('内核状态待刷新')}</small>
      )}
    </footer>
  )
}
