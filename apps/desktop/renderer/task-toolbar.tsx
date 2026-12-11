import type { ReactNode } from 'react'
import { useI18n } from './preferences'

export const TaskToolbar = ({
  tabs,
  search,
  setSearch,
  layoutToggle,
}: {
  tabs: ReactNode
  search: string
  setSearch: (value: string) => void
  layoutToggle: ReactNode
}) => {
  const { t } = useI18n()
  return (
    <div className="task-toolbar">
      {tabs}
      <label>
        <span className="visually-hidden">{t('搜索任务')}</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('搜索任务…')}
        />
      </label>
      {layoutToggle}
    </div>
  )
}
