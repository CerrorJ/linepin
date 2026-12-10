import { useState } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'
import { HumanRequestCard } from './human-request-card'

export const HumanPage = ({ actions }: { actions: WorkspaceActions }) => {
  const { t } = useI18n()
  const [history, setHistory] = useState(false)
  const requests = (actions.state?.humanRequests ?? []).filter(
    (request) => history || request.status === 'pending',
  )
  return (
    <>
      <h2>{t('人工请求')}</h2>
      <label className="check-label">
        <input
          type="checkbox"
          checked={history}
          onChange={(event) => setHistory(event.target.checked)}
        />
        {t('包含已处理记录')}
      </label>
      {!requests.length ? (
        <p className="muted">{t('当前没有待处理请求')}</p>
      ) : (
        <div className="human-request-list">
          {[...requests].reverse().map((request) => (
            <HumanRequestCard
              key={`${request.id}:${request.version}`}
              request={request}
              actions={actions}
            />
          ))}
        </div>
      )}
    </>
  )
}
