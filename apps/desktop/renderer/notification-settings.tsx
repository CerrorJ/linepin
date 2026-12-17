import type { NotificationPreferences } from '../../../packages/system-bridge/notification-contract'
import { useNotificationSettings } from './use-notification-settings'
import { useI18n } from './preferences'

const categories = [
  ['human', '任务需要澄清或审批时通知'],
  ['review', '交付物等待验收时通知'],
  ['failure', '执行失败时通知'],
] as const
type Settings = ReturnType<typeof useNotificationSettings>

export const NotificationSettings = () => {
  const settings = useNotificationSettings()
  const { t } = useI18n()
  const changed = hasNewerPreferences(settings)
  return (
    <section className="notification-settings" aria-label={t('通知与后台')}>
      <h2>{t('通知与后台')}</h2>
      <p>{t('在需要你介入时提醒。默认关闭本机通知，任务状态仍由内核维护。')}</p>
      {settings.error && (
        <p role="alert" className="error">
          {t(settings.error)}
        </p>
      )}
      {changed && (
        <p className="field-note">
          {t('通知偏好已在其他操作中更新，当前输入保留；重新载入会替换当前输入。')}
        </p>
      )}
      {!settings.status || !settings.draft ? (
        <p role="status">{t(settings.error ? '本机通知设置未载入' : '正在读取本机通知设置…')}</p>
      ) : (
        <NotificationPreferencesForm settings={settings} />
      )}
      {(settings.error || changed) && (
        <button disabled={settings.busy} onClick={() => void settings.perform('reload')}>
          {t('重新载入偏好')}
        </button>
      )}
    </section>
  )
}

const hasNewerPreferences = ({ draft, status }: Settings) =>
  draft && status && draft.version !== status.preferences.version

const NotificationPreferencesForm = ({ settings }: { settings: Settings }) => {
  const { t } = useI18n()
  const draft = settings.draft
  if (!draft) return null
  const change = (key: keyof Omit<NotificationPreferences, 'version'>, value: boolean) =>
    settings.setDraft((current) => (current ? { ...current, [key]: value } : current))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void settings.perform('save')
      }}
    >
      <label className="check-line">
        <input
          type="checkbox"
          checked={draft.enabled}
          disabled={settings.busy || (!settings.status?.supported && !draft.enabled)}
          onChange={(event) => change('enabled', event.target.checked)}
        />
        {t('启用本机系统通知')}
      </label>
      <fieldset disabled={settings.busy || !draft.enabled}>
        <legend>{t('提醒内容')}</legend>
        {categories.map(([key, label]) => (
          <label className="check-line" key={key}>
            <input
              type="checkbox"
              checked={draft[key]}
              onChange={(event) => change(key, event.target.checked)}
            />
            {t(label)}
          </label>
        ))}
      </fieldset>
      <button className="primary" disabled={settings.busy}>
        {t('保存通知偏好')}
      </button>
    </form>
  )
}
