import { useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import { useI18n, AppearanceSettings } from './preferences'
import { PageHeading } from './page-heading'
import { ModelSetup } from './model-setup'
import { SettingsRoleConnections } from './settings-role-connections'
import { NotificationSettings } from './notification-settings'
import { BackupPanel } from './backup-panel'
import { DiagnosticsPanel } from './diagnostics'
import { ExecutionEnvironment } from './settings-execution'
import { AutoTrialSetting } from './auto-trial-setting'
import './settings-runtime.css'

const sections = [
  '通用设置',
  '执行环境',
  '模型配置',
  '飞书连接',
  '通知与后台',
  '数据与备份',
  '关于与诊断',
] as const
const closeAndRestoreFocus = (close: () => void) => {
  close()
  requestAnimationFrame(() =>
    document.querySelector<HTMLButtonElement>('[data-page="settings"]')?.focus(),
  )
}

export const SettingsPage = ({
  actions,
  configureRole,
  openTask,
  close,
}: {
  actions: WorkspaceActions
  configureRole: (id: string) => void
  openTask: (id: string) => void
  close: () => void
}) => {
  const { t } = useI18n()
  const [section, setSection] = useState<(typeof sections)[number]>('通用设置')
  return (
    <section className="settings-page" aria-label={t('设置')}>
      <PageHeading title="设置">
        <button type="button" onClick={() => closeAndRestoreFocus(close)}>
          {t('返回工作区')}
        </button>
      </PageHeading>
      <div className="settings-layout">
        <nav className="settings-nav" aria-label={t('设置分类')}>
          {sections.map((item) => (
            <button
              key={item}
              aria-current={section === item ? 'page' : undefined}
              onClick={() => setSection(item)}
            >
              {t(item)}
            </button>
          ))}
        </nav>
        <SettingsContent
          section={section}
          actions={actions}
          configureRole={configureRole}
          openTask={openTask}
        />
      </div>
    </section>
  )
}

const GeneralSettings = () => {
  const { t } = useI18n()
  return (
    <>
      <section>
        <h2>{t('语言与外观')}</h2>
        <AppearanceSettings />
      </section>
      <AutoTrialSetting />
    </>
  )
}

const SettingsContent = ({
  section,
  actions,
  configureRole,
  openTask,
}: {
  section: (typeof sections)[number]
  actions: WorkspaceActions
  configureRole: (id: string) => void
  openTask: (id: string) => void
}) => (
  <div className="settings-content">
    {section === '通用设置' && <GeneralSettings />}
    {section === '执行环境' && (
      <ExecutionEnvironment
        state={actions.state}
        snapshotAvailable={actions.snapshotAvailable}
        openTask={openTask}
      />
    )}
    {section === '模型配置' && <ModelSetup actions={actions} />}
    {section === '飞书连接' && (
      <SettingsRoleConnections actions={actions} configureRole={configureRole} />
    )}
    {section === '通知与后台' && <NotificationSettings />}
    {section === '数据与备份' && <BackupPanel />}
    {section === '关于与诊断' && <DiagnosticsPanel />}
  </div>
)
