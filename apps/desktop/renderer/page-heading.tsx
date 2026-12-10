import type { ReactNode } from 'react'
import { useI18n } from './preferences'

export const PageHeading = ({
  title,
  description,
  children,
  literalTitle = false,
  literalDescription = false,
}: {
  title: string
  description?: string
  children?: ReactNode
  literalTitle?: boolean
  literalDescription?: boolean
}) => {
  const { t } = useI18n()
  return (
    <header className="page-heading">
      <div>
        <h1>{literalTitle ? title : t(title)}</h1>
        {description && <p>{literalDescription ? description : t(description)}</p>}
      </div>
      {children}
    </header>
  )
}
