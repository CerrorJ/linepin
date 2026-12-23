import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import { roleTrials } from './role-card-view'
import { RunSnapshotButton } from './run-snapshot'
import { RunReconcile } from './run-reconcile'
import { runLabel } from './task-status'

interface Context {
  role: RoleVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}

/** 试运行已取消；升级前的记录仍可查看，状态未知的进程仍须在这里核对。 */
export const RoleTrialHistory = ({ closed, ...context }: Context & { closed: () => void }) => (
  <CreateDialog
    title="历史试运行"
    autoOpen
    hideTrigger
    closeIcon
    onClosed={closed}
    error={context.actions.error}
  >
    {() => <TrialRecords {...context} />}
  </CreateDialog>
)

const TrialRecords = ({ role, state, actions }: Context) => {
  const { t } = useI18n()
  const runs = roleTrials(state, role.id)
  return (
    <section className="role-trial-history">
      <p className="field-note">{t('角色保存后即可使用，不再需要试运行。以下是升级前的记录。')}</p>
      {runs
        .filter((run) => run.processState === 'uncertain')
        .map((run) => (
          <RunReconcile key={run.id} run={run} actions={actions} />
        ))}
      {runs.map((run) => {
        const task = state.tasks.find((item) => item.id === run.taskId)
        return (
          <div key={run.id} className="role-trial-record">
            <span>
              v{run.roleSnapshot.version} · {t(runLabel(run))}
            </span>
            {task && <RunSnapshotButton task={task} run={run} state={state} actions={actions} />}
          </div>
        )
      })}
    </section>
  )
}
