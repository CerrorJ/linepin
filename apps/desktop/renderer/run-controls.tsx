import { useEffect } from 'react'
import { Icon } from './icon'
import { useI18n } from './preferences'
import type { Run, Task, Project } from '@linepin/agent-team-kernel/protocol'
import { InlineLaunch } from './task-preflight'
import { RunReconcile } from './run-reconcile'
import { useLaunchRequests } from './launch-requests'
import type { WorkspaceActions } from './use-workspace'
interface ControlsContext {
  task: Task
  run: Run | undefined
  actions: WorkspaceActions
  project: Project | undefined
}

const activeStatuses: Run['status'][] = [
  'queued',
  'preparing',
  'running',
  'waiting_input',
  'waiting_approval',
]

/** 可启动时：已登记启动意图则原位检查并启动，否则给出一个“开始/重新执行”按钮。 */
export const RunControls = ({ task, run, actions, project }: ControlsContext) => {
  const { t } = useI18n()
  const launch = useLaunchState(task, run)
  const busyRun = run && activeRunView(run, actions)
  if (busyRun) return busyRun
  if (!launch.startable) return null
  if (launch.requested)
    return (
      <InlineLaunch
        task={task}
        run={run}
        project={project}
        actions={actions}
        settle={launch.settle}
      />
    )
  return (
    <div className="run-controls">
      {/* 首次执行是主动作；失败后的重试跟在失败说明下面，用次级按钮，不抢对话的视觉重心。 */}
      <button
        className={run ? undefined : 'primary'}
        disabled={actions.busy}
        onClick={launch.request}
      >
        {t(run ? '重新执行' : '开始执行')}
      </button>
    </div>
  )
}

const useLaunchState = (task: Task, run: Run | undefined) => {
  const launches = useLaunchRequests()
  const startable = task.status === 'ready' && (!run || run.processState === 'confirmed_ended')
  const requested = launches.requested(task.id)
  // 内核已建 Run 后立即清除意图，避免该 Run 失败回到可启动时被自动重试。
  useEffect(() => {
    if (requested && !startable) launches.settle(task.id)
  }, [requested, startable, launches, task.id])
  return {
    startable,
    requested,
    request: () => launches.request(task.id),
    settle: () => launches.settle(task.id),
  }
}

const activeRunView = (run: Run, actions: WorkspaceActions) => {
  if (run.processState === 'uncertain') return <RunReconcile run={run} actions={actions} />
  if (run.status === 'stopping') return <RunNotice text="正在停止…" />
  if (activeStatuses.includes(run.status)) return <StopRun run={run} actions={actions} />
  return undefined
}

const RunNotice = ({ text }: { text: string }) => {
  const { t } = useI18n()
  return <p role="status">{t(text)}</p>
}

const StopRun = ({ run, actions }: { run: Run; actions: WorkspaceActions }) => {
  const { t } = useI18n()
  return (
    <div className="run-controls">
      <button
        type="button"
        data-shortcut="stop"
        disabled={actions.busy}
        onClick={() => {
          void actions.execute({ type: 'run.stop', runId: run.id, expectedVersion: run.version })
        }}
      >
        <Icon name="stop" />
        {t('停止')}
      </button>
    </div>
  )
}
