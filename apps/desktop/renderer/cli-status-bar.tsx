import { useId, useState } from 'react'
import type { CliCheckInput, WorkspaceSnapshot } from '@weftpilot/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { CliIdentity, cliNames } from './cli-identity'
import { CliRuntimeDetail, type CliRuntimeContext } from './cli-runtime-detail'
import { CreateDialog } from './create-dialog'
import { formatUsedQuota, quotaWindowLabel } from './cli-account-usage'
import { useCliCheck } from './use-cli-check'
import './cli-runtime-detail.css'

type Cli = CliCheckInput['cli']
const engines = ['claude', 'codex'] as const

/** 执行数量来自进程状态，版本与账户状态来自各自的显式检查。 */
export const CliStatusBar = ({
  state,
  snapshotAvailable,
  openTask,
}: {
  state: WorkspaceSnapshot | undefined
  snapshotAvailable: boolean
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <footer className="cli-status-bar" aria-label={t('CLI 状态')}>
      <span>{t('CLI 状态')}</span>
      {state ? (
        engines.map((cli) => (
          <CliStatusItem
            key={cli}
            cli={cli}
            state={state}
            snapshotAvailable={snapshotAvailable}
            openTask={openTask}
          />
        ))
      ) : (
        <small>{t('内核状态待刷新')}</small>
      )}
    </footer>
  )
}

const CliStatusItem = ({
  cli,
  state,
  snapshotAvailable,
  openTask,
}: {
  cli: Cli
  state: WorkspaceSnapshot
  snapshotAvailable: boolean
  openTask: (id: string) => void
}) => {
  const { t, language } = useI18n()
  const summaryId = useId()
  const [open, setOpen] = useState(false)
  const checks = useCliCheck(cli)
  const runs = state.runs.filter((run) => run.roleSnapshot.cli === cli)
  const active = runs.filter((run) => run.status === 'running' && run.processState === 'active')
  const runtime = { cli, runs, state, checks, openTask, snapshotAvailable }
  const usage = checks.results.usage?.usage?.windows.find(
    (window) => window.resetsAt !== undefined && window.resetsAt * 1000 > Date.now(),
  )
  return (
    <div className="cli-status-item">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${cliNames[cli]} · ${t('查看 CLI 状态')}`}
        aria-describedby={summaryId}
        onClick={() => setOpen(true)}
      >
        <i
          className={snapshotAvailable && active.length ? 'cli-running-dot' : 'cli-idle-dot'}
          aria-hidden="true"
        />
        <strong>
          <CliIdentity cli={cli} />
        </strong>
        <small id={summaryId}>
          {snapshotAvailable ? `${active.length} ${t('项执行中')}` : t('内核状态待刷新')}
          {usage && cli === 'claude' && ` · ${t('上次回传')}`}
          {usage &&
            ` · ${quotaWindowLabel(usage.minutes, language)} ${formatUsedQuota(usage.usedPercent, language)}`}
        </small>
      </button>
      {open && <CliStatusDialog runtime={runtime} onClosed={() => setOpen(false)} />}
    </div>
  )
}

const CliStatusDialog = ({
  runtime,
  onClosed,
}: {
  runtime: CliRuntimeContext
  onClosed: () => void
}) => (
  <CreateDialog title="CLI 状态详情" error="" closeIcon hideTrigger autoOpen onClosed={onClosed}>
    {(close) => (
      <CliRuntimeDetail
        {...runtime}
        openTask={(id) => {
          close()
          runtime.openTask(id)
        }}
      />
    )}
  </CreateDialog>
)
