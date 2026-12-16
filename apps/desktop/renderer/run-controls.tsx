import { useI18n } from './preferences'
import type { Run, Task, Project } from '@linepin/agent-team-kernel/protocol'
import { TaskPreflightButton } from './task-preflight'
import type { WorkspaceActions } from './use-workspace'
interface ControlsContext {
  task: Task
  run: Run | undefined
  actions: WorkspaceActions
  project: Project | undefined
}
export const RunControls = ({ task, run, actions, project }: ControlsContext) => {
  const { t } = useI18n()
  if (!run) return <StartRun task={task} actions={actions} project={project} />
  if (run.processState === 'uncertain')
    return (
      <p role="status">
        {t('内核无法确认原进程是否结束，已阻止重试与继续写入。请保留现场并查看诊断。')}
      </p>
    )
  if (run.status === 'stopping')
    return <p role="status">{t('停止请求已记录，正在确认进程树结束。')}</p>
  const stop = ['queued', 'preparing', 'running', 'waiting_input', 'waiting_approval'].includes(
    run.status,
  )
  const retry = run.processState === 'confirmed_ended' && task.status === 'ready'
  return (
    <div className="run-controls">
      {stop && (
        <button
          disabled={actions.busy}
          onClick={() => {
            void actions.execute({ type: 'run.stop', runId: run.id, expectedVersion: run.version })
          }}
        >
          {t(stopCaption(run.status))}
        </button>
      )}
      {retry && (
        <TaskPreflightButton
          task={task}
          project={project}
          actions={actions}
          input={{ operation: 'retry', id: run.id, expectedVersion: run.version }}
        />
      )}
    </div>
  )
}

const stopCaption = (status: Run['status']): string =>
  ['waiting_input', 'waiting_approval'].includes(status) ? '结束等待并停止' : '请求停止'

const StartRun = ({ task, actions, project }: Omit<ControlsContext, 'run'>) => {
  return task.status === 'ready' ? (
    <TaskPreflightButton
      task={task}
      project={project}
      actions={actions}
      input={{
        operation: task.purpose === 'team_parent' ? 'team' : 'start',
        id: task.id,
        expectedVersion: task.version,
      }}
    />
  ) : null
}
