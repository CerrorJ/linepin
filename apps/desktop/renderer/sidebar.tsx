import type { ReactNode } from 'react'
import { useI18n } from './preferences'
import { footerNavigation, type NavigationId } from './navigation'
import { NavigationIcon } from './navigation-icon'

/** 侧栏外框：品牌、工作区（对话入口与项目）和底部低频配置入口。 */
export const Sidebar = ({
  page,
  navigate,
  workflow,
  running,
}: {
  page: NavigationId
  navigate: (page: NavigationId) => void
  workflow: ReactNode
  running: boolean
}) => {
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="./brand/mark.svg" alt="" width="22" />
        <strong>
          Linepin <span>拾线</span>
        </strong>
      </div>
      <nav className="sidebar-navigation" aria-label={t('主导航')}>
        {workflow}
        <div className="primary-navigation">
          {footerNavigation.map((item) => (
            <button
              type="button"
              className="nav-item"
              key={item.id}
              aria-label={t(item.label)}
              data-page={item.id}
              aria-current={(item.pages as readonly string[]).includes(page) ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <NavigationIcon name={item.id} />
              <span>{t(item.label)}</span>
              {item.id === 'settings' && running && (
                <i
                  className="cli-running-dot sidebar-running-dot"
                  title={t('有执行正在进行')}
                  aria-label={t('有执行正在进行')}
                />
              )}
            </button>
          ))}
        </div>
      </nav>
    </aside>
  )
}
