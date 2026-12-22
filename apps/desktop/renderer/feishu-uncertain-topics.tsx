import { useState, type FormEvent } from 'react'
import type { Task } from '@linepin/agent-team-kernel/protocol'
import type { ProjectChannel } from './use-project-feishu'
import { useI18n } from './preferences'
import './owner-confirmation.css'

/** 首发结果不明的话题不会自动重发；再次同步会新建消息，可能与群里已有的重复。 */
export const FeishuUncertainTopics = ({
  channel,
  tasks,
}: {
  channel: ProjectChannel
  tasks: Task[]
}) => {
  const { t } = useI18n()
  const [selected, select] = useState<string[]>([])
  const uncertain = (channel.status?.topics ?? []).filter(
    (topic) => topic.error === 'FEISHU_DELIVERY_UNCERTAIN',
  )
  const taskIds = uncertain.map((topic) => topic.taskId).filter((id) => selected.includes(id))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await channel.change({ action: 'sync', taskIds })) select([])
  }
  if (!uncertain.length) return null
  return (
    <section className="owner-confirmation" aria-label={t('需要核对的话题')}>
      <h4>{t('需要核对的话题')}</h4>
      <p>{t('不确定下列话题的消息是否已经发到群里。请先在群里查看；重新发送可能产生重复消息。')}</p>
      <form onSubmit={(event) => void submit(event)}>
        {uncertain.map(({ taskId }) => (
          <label key={taskId} className="owner-consent">
            <input
              type="checkbox"
              checked={selected.includes(taskId)}
              disabled={channel.busy}
              onChange={(event) =>
                select((current) =>
                  event.target.checked
                    ? [...current, taskId]
                    : current.filter((id) => id !== taskId),
                )
              }
            />
            <span>{tasks.find((task) => task.id === taskId)?.title ?? taskId.slice(0, 8)}</span>
          </label>
        ))}
        <button disabled={channel.busy || !taskIds.length || taskIds.length > 500}>
          {t('群里没有，重新发送')}
        </button>
      </form>
    </section>
  )
}
