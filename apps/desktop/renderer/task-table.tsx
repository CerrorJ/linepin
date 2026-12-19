import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { taskOwnerName } from './task-owner'
import { latestTaskRun } from './task-display'
import { TaskStatusBadge } from './task-status-badge'
import { TaskProgress } from './task-progress'

export const TaskTable = ({
  tasks,
  state,
  selectTask,
}: {
  tasks: Task[]
  state: WorkspaceSnapshot
  selectTask: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <div className="task-table-scroll">
      <table className="task-table">
        <thead>
          <tr>
            {['任务', '状态', '进度', '执行者'].map((label) => (
              <th key={label}>{t(label)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...tasks].reverse().map((task) => (
            <TaskRow key={task.id} task={task} state={state} selectTask={selectTask} />
          ))}
        </tbody>
      </table>
      {!tasks.length && <p className="empty-state">{t('没有符合条件的任务')}</p>}
    </div>
  )
}

const TaskRow = ({
  task,
  state,
  selectTask,
}: {
  task: Task
  state: WorkspaceSnapshot
  selectTask: (id: string) => void
}) => {
  const run = latestTaskRun(state.runs, task.id)
  const children = state.tasks.filter((item) => item.parentTaskId === task.id)
  const owner = taskOwnerName({ run, task, roles: state.roles })
  return (
    <tr>
      <td>
        <button className="task-title" data-task-id={task.id} onClick={() => selectTask(task.id)}>
          <strong>{task.title}</strong>
        </button>
      </td>
      <td>
        <TaskStatusBadge task={task} run={run} />
      </td>
      <td>
        <TaskProgress tasks={children} />
      </td>
      <td>{owner ?? '—'}</td>
    </tr>
  )
}
