import type { ReactNode } from 'react'
import { Icon, type IconName } from './icon'
import { useI18n } from './preferences'

/** 空状态统一为图标、标题、一句说明和可选的下一步。 */
export const EmptyState = ({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName
  title: string
  description?: string
  children?: ReactNode
}) => {
  const { t } = useI18n()
  return (
    <section className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={24} />
      </span>
      <h2>{t(title)}</h2>
      {description && <p>{t(description)}</p>}
      {children}
    </section>
  )
}
