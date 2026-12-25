import { useState } from 'react'
import type { Task, ProjectFeishuStatus } from '@linepin/agent-team-kernel/protocol'
import type { ProjectChannel } from './use-project-feishu'
import { useI18n } from './preferences'
import { taskLabels } from './task-status'

export const FeishuHistory = ({ channel, tasks }: { channel: ProjectChannel; tasks: Task[] }) => {
  const { t } = useI18n()
  const [selected, select] = useState<string[]>([])
  const status = channel.status!
  const history = availableHistory(tasks, status)
  const taskIds = history.filter((task) => selected.includes(task.id)).map((task) => task.id)
  const sync = async () => {
    if (await channel.change({ action: 'sync', taskIds })) select([])
  }
  if (!history.length) return <p className="field-note">{t('没有可同步的历史对话')}</p>
  return (
    <details className="topic-history">
      <summary>
        {t('选择历史对话')} · {history.length}
      </summary>
      <p className="field-note">
        {t('群成员可见标题、执行状态、人工请求和回答全文。只有授权所有者可以派活和处理请求。')}
      </p>
      <HistoryList history={history} taskIds={taskIds} select={select} busy={channel.busy} />
      <div className="topic-actions">
        <button
          type="button"
          disabled={channel.busy}
          onClick={() =>
            select(history.filter((item) => item.status === 'in_progress').map((item) => item.id))
          }
        >
          {t('选择进行中')}
        </button>
        <button
          type="button"
          className="primary"
          disabled={channel.busy || !taskIds.length || taskIds.length > 500}
          onClick={() => void sync()}
        >
          {t('同步所选对话')} · {taskIds.length}
        </button>
      </div>
      {taskIds.length > 500 && <p role="alert">{t('一次最多选择 500 条对话。')}</p>}
    </details>
  )
}

const availableHistory = (tasks: Task[], status: ProjectFeishuStatus) => {
  const synced = new Set(status.topics.map((topic) => topic.taskId))
  return tasks
    .filter(
      (task) =>
        task.projectId === status.projectId &&
        !task.archivedAt &&
        !task.parentTaskId &&
        task.purpose !== 'role_trial' &&
        !synced.has(task.id),
    )
    .reverse()
}

const HistoryList = ({
  history,
  taskIds,
  select,
  busy,
}: {
  history: Task[]
  taskIds: string[]
  select: (value: string[]) => void
  busy: boolean
}) => {
  const { t } = useI18n()
  return (
    <div className="topic-list">
      {history.map((task) => (
        <label key={task.id}>
          <input
            type="checkbox"
            checked={taskIds.includes(task.id)}
            disabled={busy}
            onChange={(event) =>
              select(
                event.target.checked
                  ? [...taskIds, task.id]
                  : taskIds.filter((id) => id !== task.id),
              )
            }
          />
          <span>
            {task.title}
            <small>
              {t(taskLabels[task.status])} · {new Date(task.createdAt).toLocaleString()} ·{' '}
              {task.id.slice(0, 8)}
            </small>
          </span>
        </label>
      ))}
    </div>
  )
}
