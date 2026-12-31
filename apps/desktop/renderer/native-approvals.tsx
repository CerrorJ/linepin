import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { latestTaskRun } from './task-display'
import { cliDisplayName } from './default-executors'
import './native-approvals.css'

/** 只显示当前任务、当前 Run 的即时请求。由内核复核身份、连接与过期时间。 */
interface NativeProps {
  task: Task
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}
export const NativeApprovals = ({ task, state, actions }: NativeProps) => {
  const { t } = useI18n()
  const run = latestTaskRun(state.runs, task.id)
  if (!run?.nativeApproval) return null
  const requests = state.nativeRequests?.filter((item) => item.runId === run.id) ?? []
  if (!requests.length) return <small className="field-note">{t('已启用原生权限询问')}</small>
  return (
    <div className="native-requests">
      {requests.map((item) => {
        const decide = (decision: 'deny' | 'allow-once') =>
          void actions.execute({
            type: 'run.native.resolve',
            runId: run.id,
            requestId: item.id,
            decision,
          })
        const disabled =
          actions.busy ||
          !actions.snapshotAvailable ||
          run.status !== 'running' ||
          Date.parse(item.expiresAt) <= Date.now()
        return (
          <section key={item.id} aria-label={t('原生权限请求')}>
            <strong>
              {cliDisplayName[run.roleSnapshot.cli]} · {item.tool}
            </strong>
            <pre dir="ltr">{item.detail}</pre>
            <div>
              <small>
                {t('到期自动拒绝')} {new Date(item.expiresAt).toLocaleTimeString()}
              </small>
              <button type="button" disabled={disabled} onClick={() => decide('deny')}>
                {t('拒绝本次')}
              </button>
              <button type="button" disabled={disabled} onClick={() => decide('allow-once')}>
                {t('仅允许本次')}
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}
