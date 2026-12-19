import { useState } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { RoleChannelStatus } from './role-channel-status'

/** 卡片只投影配置维度；实际连接要展开后实时查询，不能由绑定存在推断。 */
export const roleChannelLabel = (role: RoleVersion): string => {
  if (role.feishuBinding === undefined) return '保留旧工作空间渠道'
  if (role.feishuBinding === null) return '暂不接入飞书'
  return role.feishuBinding.enabled ? '飞书绑定已配置' : '飞书绑定未启用'
}

/** 飞书连接属于角色本身：在成员卡片上展开查看实时连接，配置仍在角色编辑里。 */
export const RoleChannelToggle = ({
  role,
  state,
}: {
  role: RoleVersion
  state: WorkspaceSnapshot
}) => {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        className="role-channel-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {t('飞书')} · {t(roleChannelLabel(role))}
      </button>
      {open && <RoleChannelStatus key={`${role.id}@${role.version}`} role={role} state={state} />}
    </>
  )
}

/**
 * 删除即内核归档：成员列表和执行者选择里不再出现，历史记录保留。
 * 先在卡片内确认，避免误点；内核拒绝时（仍在团队中、正在执行）原样显示原因。
 */
export const RoleArchive = ({
  role,
  state,
  actions,
}: {
  role: RoleVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)
  const readiness = state.roleReadiness.find((item) => item.roleId === role.id)
  if (!confirming)
    return (
      <button type="button" className="role-archive" onClick={() => setConfirming(true)}>
        {t('删除')}
      </button>
    )
  return (
    <div className="role-archive-confirm" role="group" aria-label={t('确认删除执行者')}>
      <p>{t('删除后不能再用于新对话，已有记录保留。')}</p>
      <button
        type="button"
        className="danger"
        disabled={actions.busy}
        onClick={() =>
          void actions.execute({
            type: 'role.archive',
            roleId: role.id,
            expectedReadinessVersion: readiness?.version ?? 0,
          })
        }
      >
        {t('确认删除')}
      </button>
      <button type="button" onClick={() => setConfirming(false)}>
        {t('取消')}
      </button>
    </div>
  )
}
