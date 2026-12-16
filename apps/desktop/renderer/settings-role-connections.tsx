import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { FeishuPage } from './feishu-page'

/**
 * 飞书连接本质是“角色 ↔ 飞书机器人”，配置和实时状态都在成员卡片与角色编辑里。
 * 设置里只留旧工作空间渠道的兼容入口，供仍继承旧渠道的角色使用。
 */
export const SettingsRoleConnections = ({
  actions,
  openMembers,
}: {
  actions: WorkspaceActions
  openMembers: () => void
}) => {
  const { t } = useI18n()
  return (
    <section className="settings-role-connections" aria-label={t('飞书连接')}>
      <h2>{t('飞书连接')}</h2>
      <p>{t('每位成员可以连接自己的飞书机器人：在成员卡片上查看连接，编辑成员时配置。')}</p>
      <button type="button" className="settings-open-members" onClick={openMembers}>
        {t('前往成员')}
      </button>
      <details className="legacy-feishu">
        <summary>{t('旧工作空间渠道（兼容）')}</summary>
        <p className="field-note">{t('仅继承旧渠道的角色使用此配置；独立角色绑定不被覆盖。')}</p>
        <FeishuPage actions={actions} />
      </details>
    </section>
  )
}
