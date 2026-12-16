import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { RoleCopy } from './role-copy'

/**
 * 内置执行者的卡片：配置由内核固定，不提供编辑、试运行或停用，只能复制成普通角色再改。
 * 就绪不经试运行；执行前检查仍会确认 CLI 在本机可用。
 */
export const BuiltinRoleCard = ({
  role,
  actions,
  copied,
}: {
  role: RoleVersion
  actions: WorkspaceActions
  copied: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <article
      className="role-card builtin"
      data-role-id={role.id}
      data-role-version={role.version}
      aria-label={role.name}
    >
      <div className="role-card-main">
        <span className="role-card-top">
          <span className="role-avatar" aria-hidden="true">
            {Array.from(role.name)[0]}
          </span>
          <span className="role-card-identity">
            <strong>{role.name}</strong>
          </span>
          <span className="badge role-builtin-badge">{t('内置')}</span>
        </span>
        <span className="role-card-description">
          {t('本机检测到的 CLI，配置固定，无需试运行，可以直接执行任务。')}
        </span>
        <span className="role-card-runtime">
          <span>{role.cli}</span>
          <span>{t('CLI 默认模型')}</span>
        </span>
      </div>
      <div className="role-card-footer">
        <span className="badge">{t('已就绪')}</span>
        <span className="muted">{t('允许修改项目文件')}</span>
      </div>
      <p className="role-card-permission">{t('需要不同配置时，复制为新角色再修改。')}</p>
      <div className="role-card-actions">
        <RoleCopy role={role} actions={actions} copied={copied} />
      </div>
    </article>
  )
}
