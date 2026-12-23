import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { RoleChannelStatus } from './role-channel-status'
import { RoleConfigurationReview } from './role-review'

/** 保存成功即可用；这里只回显本次确切版本，不再安排试运行。 */
export const RoleSavedSummary = ({
  role,
  state,
}: {
  role: RoleVersion | undefined
  state: WorkspaceSnapshot | undefined
}) => {
  const { t } = useI18n()
  if (!role || !state) return <p role="status">{t('正在读取已保存版本…')}</p>
  return (
    <section className="role-saved" data-role-version={role.version}>
      <p className="field-note">{t('新对话和团队可以直接选用；已有执行保留当时的配置。')}</p>
      <RoleConfigurationReview role={role} state={state} />
      <RoleChannelStatus key={`${role.id}@${role.version}`} role={role} state={state} />
    </section>
  )
}
