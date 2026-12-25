import { useState } from 'react'
import type { Task, ProjectFeishuStatus } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { useProjectFeishu } from './use-project-feishu'
import { workflow } from './desktop-api'
import { CreateDialog } from './create-dialog'

export const ConversationTopic = ({ task }: { task: Task }) => {
  const { t } = useI18n()
  const { status, error, change, busy } = useProjectFeishu(task.projectId)
  const group = status?.group
  if (!group || task.archivedAt || task.purpose === 'role_trial') return null
  const taskId = task.parentTaskId ?? task.id
  const topic = status.topics.find((item) => item.taskId === taskId)
  if (!topic && task.parentTaskId) return null
  if (!topic)
    return (
      <CreateDialog key={status.version} title="同步到飞书" primary={false} error={error}>
        {(close) => (
          <div className="topic-settings">
            <strong>
              {task.title} → {group.name}
            </strong>
            <p>
              {t(
                '群成员可见标题、执行状态、人工请求和回答全文。只有授权所有者可以派活和处理请求。',
              )}
            </p>
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={async () => {
                if (await change({ action: 'sync', taskIds: [taskId] })) close()
              }}
            >
              {t('确认同步')}
            </button>
          </div>
        )}
      </CreateDialog>
    )
  return (
    <TopicLink
      topic={topic}
      projectId={task.projectId}
      name={group.name}
      problem={connectionIssue(group, error)}
    />
  )
}

const TopicLink = ({
  topic,
  projectId,
  name,
  problem,
}: {
  topic: ProjectFeishuStatus['topics'][number]
  projectId: string
  name: string
  problem: string
}) => {
  const { t } = useI18n()
  const [failed, setFailed] = useState(false)
  const open = async () => {
    setFailed(false)
    try {
      await workflow().openProjectTopic({ projectId, taskId: topic.taskId })
    } catch {
      setFailed(true)
    }
  }
  const issue = topic.error || problem
  const label = topic.link?.startsWith('https://applink.feishu.cn/client/')
    ? '打开飞书话题'
    : '打开飞书群'
  return (
    <button
      type="button"
      disabled={!topic.messageId}
      onClick={() => void open()}
      title={issue ? t(issue) : name}
    >
      {t(
        failed
          ? '打开失败，请重试'
          : issue
            ? '飞书同步异常'
            : topic.messageId
              ? label
              : '等待飞书同步',
      )}
    </button>
  )
}

const connectionIssue = (group: NonNullable<ProjectFeishuStatus['group']>, error: string) =>
  group.error || error || (group.state === 'disconnected' ? '未连接' : '')
