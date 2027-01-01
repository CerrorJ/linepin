import type { NativeRequest, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { latestTaskRun } from './task-display'
import { cliDisplayName } from './default-executors'
import { NativeQuestions } from './native-questions'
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
        const disabled =
          actions.busy ||
          !actions.snapshotAvailable ||
          run.status !== 'running' ||
          Date.parse(item.expiresAt) <= Date.now()
        if (item.questions)
          return (
            <NativeQuestions
              key={item.id}
              request={item}
              engine={cliDisplayName[run.roleSnapshot.cli]}
              actions={actions}
              disabled={disabled}
            />
          )
        return (
          <PermissionDecision
            key={item.id}
            item={item}
            engine={cliDisplayName[run.roleSnapshot.cli]}
            actions={actions}
            disabled={disabled}
          />
        )
      })}
    </div>
  )
}

const PermissionPurpose = ({ item }: { item: NativeRequest }) => {
  const { t } = useI18n()
  if (!item.purpose) return null
  return (
    <p className="field-note">
      {t(
        item.purpose === 'host-query'
          ? '仅允许读取当前项目的计划或运行记录。'
          : '仅允许向纬舟提交本次请求。需要业务审批时，仍须在对应业务卡片中决定。',
      )}
    </p>
  )
}

const PermissionDecision = ({
  item,
  engine,
  actions,
  disabled,
}: {
  item: NativeRequest
  engine: string
  actions: WorkspaceActions
  disabled: boolean
}) => {
  const { t } = useI18n()
  const decide = (decision: 'deny' | 'allow-once') =>
    void actions.execute({
      type: 'run.native.resolve',
      runId: item.runId,
      requestId: item.id,
      decision,
    })
  return (
    <section key={item.id} aria-label={t('原生权限请求')}>
      <strong>
        {engine} · {item.tool}
      </strong>
      <PermissionPurpose item={item} />
      <pre dir="ltr">{item.detail === '{}' ? t('无参数') : item.detail}</pre>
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
}
