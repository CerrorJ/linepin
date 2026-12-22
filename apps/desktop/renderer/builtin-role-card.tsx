import { useState } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { RoleAvatar } from './avatar'
import { Menu } from './menu'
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
  const [copying, setCopying] = useState(false)
  return (
    <article
      className="role-card builtin"
      data-role-id={role.id}
      data-role-version={role.version}
      aria-label={role.name}
    >
      <div className="role-card-main">
        <RoleAvatar role={role} />
        <strong>{role.name}</strong>
        <span className="badge">{t('内置')}</span>
        <span className="role-card-description">{t('本机 CLI，配置固定，可以直接使用。')}</span>
      </div>
      <div className="role-card-runtime">
        <span>{t('CLI 默认模型')}</span>
        <small>{t('允许修改项目文件')}</small>
      </div>
      <span className="badge role-card-status" data-tone="success">
        {t('已就绪')}
      </span>
      <Menu
        label={`${t('成员操作')} · ${role.name}`}
        items={[{ label: t('复制配置'), icon: 'copy', select: () => setCopying(true) }]}
      />
      {copying && (
        <RoleCopy role={role} actions={actions} copied={copied} closed={() => setCopying(false)} />
      )}
    </article>
  )
}
