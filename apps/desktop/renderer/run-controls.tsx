import { useI18n } from './preferences'
import type { Run, Task, Project } from '@linepin/agent-team-kernel/protocol'
import { canStop, hasComposer, startLabel } from './composer-mode'
import { StopButton } from './composer-actions'
import { InlineLaunch } from './task-preflight'
import { RunReconcile } from './run-reconcile'
import { useRunLaunch } from './use-run-launch'
import type { WorkspaceActions } from './use-workspace'

interface ControlsContext {
  task: Task
  run: Run | undefined
  actions: WorkspaceActions
  project: Project | undefined
}

/**
 * 对话正文里只放需要说明的执行状态：启动检查、正在停止和待核对的进程。
 * 开始与停止都在输入框的按钮上；没有输入框的子任务和旧固定分工才在这里给出按钮。
 */
export const RunControls = (context: ControlsContext) => {
  const { task, run, actions, project } = context
  const { t } = useI18n()
  const launch = useRunLaunch(task, run)
  if (run?.processState === 'uncertain') return <RunReconcile run={run} actions={actions} />
  if (run?.status === 'stopping') return <p role="status">{t('正在停止…')}</p>
  if (launch.startable && launch.requested)
    return (
      <InlineLaunch
        task={task}
        run={run}
        project={project}
        actions={actions}
        settle={launch.settle}
      />
    )
  return hasComposer(task) ? null : <DetachedControls {...context} launch={launch} />
}

const DetachedControls = ({
  run,
  actions,
  launch,
}: ControlsContext & { launch: ReturnType<typeof useRunLaunch> }) => {
  const { t } = useI18n()
  const stoppable = canStop(run)
  if (!stoppable && !launch.startable) return null
  return (
    <div className="run-controls">
      {stoppable ? (
        <StopButton run={run} actions={actions} />
      ) : (
        <button
          className={run ? undefined : 'primary'}
          disabled={actions.busy}
          onClick={launch.request}
        >
          {t(startLabel(run))}
        </button>
      )}
    </div>
  )
}
