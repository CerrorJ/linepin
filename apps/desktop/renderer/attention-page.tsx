import { useState } from 'react'
import { AttentionDetail } from './attention-detail'
import { attentionItems, resolvedItems, type AttentionItem } from './attention-items'
import { requestStatus } from './human-request-card'
import { projectLabel } from './direct-workspace'
import { EmptyState } from './empty-state'
import { PageHeading } from './page-heading'
import { useI18n } from './preferences'
import { TaskStatusBadge } from './task-status-badge'
import type { WorkspaceActions } from './use-workspace'
import './attention.css'

/** 跨项目汇总需要所有者决定的事项：左侧选择，右侧看依据并直接处理。 */
export const AttentionPage = ({
  actions,
  openTask,
}: {
  actions: WorkspaceActions
  openTask: (id: string) => void
}) => {
  const { t } = useI18n()
  const [selected, select] = useState('')
  const [history, setHistory] = useState(false)
  const state = actions.state
  if (!state) return <p role="status">{t('正在读取内核状态…')}</p>
  const pending = attentionItems(state)
  const resolved = resolvedItems(state)
  const items = history ? [...pending, ...resolved] : pending
  // 处理完一项后它会离开列表，自动停在剩下的第一项，便于连续处理。
  const current = items.find((item) => item.key === selected) ?? items[0]
  return (
    <section className="attention-page" aria-label={t('需要你处理')}>
      <PageHeading title="需要你处理">
        {resolved.length > 0 && (
          <label className="check-label">
            <input
              type="checkbox"
              checked={history}
              onChange={(event) => setHistory(event.target.checked)}
            />
            {t('包含已处理记录')}
          </label>
        )}
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {current ? (
        <div className="attention-layout">
          <AttentionList items={items} current={current.key} select={select} />
          <AttentionDetail key={current.key} item={current} actions={actions} openTask={openTask} />
        </div>
      ) : (
        <EmptyState
          icon="check"
          title="没有需要你处理的事项"
          description="需要你批准、回答或验收时，会出现在这里。"
        />
      )}
    </section>
  )
}

const AttentionList = ({
  items,
  current,
  select,
}: {
  items: AttentionItem[]
  current: string
  select: (key: string) => void
}) => {
  const { t } = useI18n()
  return (
    <ul className="attention-list" aria-label={t('待处理事项')}>
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            className="nav-item attention-item"
            data-attention-task={item.task.id}
            aria-current={item.key === current ? 'page' : undefined}
            onClick={() => select(item.key)}
          >
            <strong>{item.task.title}</strong>
            <span>{projectLabel(item.project, t)}</span>
            <ItemStatus item={item} />
          </button>
        </li>
      ))}
    </ul>
  )
}

const ItemStatus = ({ item }: { item: AttentionItem }) => {
  const { t } = useI18n()
  if (item.kind === 'request' && item.request.status !== 'pending')
    return <span className="badge">{t(requestStatus(item.request))}</span>
  return <TaskStatusBadge task={item.task} run={item.run} />
}
