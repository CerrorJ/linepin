import { useId, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useI18n } from './preferences'

const tabs = [
  { id: 'conversation', label: '对话' },
  { id: 'delivery', label: '交付与验收' },
  { id: 'runs', label: '执行记录' },
] as const
export type DetailTab = (typeof tabs)[number]['id']

export const useTaskDetailTabs = () => {
  const base = useId()
  const [selected, select] = useState<DetailTab>('conversation')
  const tabId = (tab: DetailTab) => base + '-tab-' + tab
  const panelId = (tab: DetailTab) => base + '-panel-' + tab
  return { tabId, panelId, selected, select }
}

type Tabs = ReturnType<typeof useTaskDetailTabs>

export const TaskDetailTabs = ({ state }: { state: Tabs }) => {
  const { t } = useI18n()
  return (
    <div role="tablist" className="task-detail-tabs" aria-label={t('任务详情')}>
      {tabs.map(({ id, label }, index) => (
        <button
          type="button"
          role="tab"
          key={id}
          id={state.tabId(id)}
          aria-selected={state.selected === id}
          aria-controls={state.panelId(id)}
          tabIndex={state.selected === id ? 0 : -1}
          onClick={() => state.select(id)}
          onKeyDown={(event) => navigateTabs(event, index, state)}
        >
          {t(label)}
        </button>
      ))}
    </div>
  )
}

const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number, state: Tabs) => {
  const last = tabs.length - 1
  const targets: Record<string, number> = {
    Home: 0,
    End: last,
    ArrowLeft: index === 0 ? last : index - 1,
    ArrowRight: index === last ? 0 : index + 1,
  }
  const next = tabs[targets[event.key] ?? -1]
  if (!next) return
  event.preventDefault()
  state.select(next.id)
  document.getElementById(state.tabId(next.id))?.focus()
}

export const TaskDetailPanel = ({
  tab,
  state,
  children,
}: {
  tab: DetailTab
  state: Tabs
  children: ReactNode
}) => (
  <section
    role="tabpanel"
    id={state.panelId(tab)}
    aria-labelledby={state.tabId(tab)}
    className="task-detail-content"
    hidden={state.selected !== tab}
    tabIndex={0}
  >
    {children}
  </section>
)
