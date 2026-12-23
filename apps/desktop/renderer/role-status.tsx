import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { roleCardStatus } from './role-card-view'

/** 状态颜色只对应文字含义，是否可执行仍由内核在启动时判断。 */
export const RoleStatus = ({ role, state }: { role: RoleVersion; state: WorkspaceSnapshot }) => {
  const { t } = useI18n()
  const status = roleCardStatus(state, role)
  return (
    <span className="badge role-card-status" data-tone={status === '可用' ? 'success' : undefined}>
      {t(status)}
    </span>
  )
}
