import { useState } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'
import { HumanRequestCard } from './human-request-card'

export const HumanPage = ({
  actions,
  projectId,
  openTask,
}: {
  actions: WorkspaceActions
  /** 缺省时汇总全部项目，用于“需要你处理”页。 */
  projectId?: string
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const [history, setHistory] = useState(false)
  const state = actions.state
  const scoped = new Set(
    state?.tasks
      .filter((task) => !projectId || task.projectId === projectId)
      .map((task) => task.id),
  )
  const requests = (state?.humanRequests ?? []).filter((request) => scoped.has(request.taskId))
  const visible = history ? requests : requests.filter((request) => request.status === 'pending')
  if (!requests.length) return null
  return (
    <section className="human-panel">
      <h2>{t('人工请求')}</h2>
      <label className="check-label">
        <input
          type="checkbox"
          checked={history}
          onChange={(event) => setHistory(event.target.checked)}
        />
        {t('包含已处理记录')}
      </label>
      {!visible.length ? (
        <p className="muted">{t('当前没有待处理请求')}</p>
      ) : (
        <div className="human-request-list">
          {[...visible].reverse().map((request) => (
            <HumanRequestCard
              key={`${request.id}:${request.version}`}
              request={request}
              openTask={openTask}
              actions={actions}
            />
          ))}
        </div>
      )}
    </section>
  )
}
