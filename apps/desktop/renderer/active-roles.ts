import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'

type RoleState = Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness'>

/** 已删除（归档）的角色只为历史记录保留；成员列表和各类选择里不再出现。 */
export const activeRoles = (state: RoleState): RoleVersion[] => {
  const archived = new Set(
    state.roleReadiness.filter((item) => item.archivedAt).map((item) => item.roleId),
  )
  return latestVersions(state.roles).filter((role) => !archived.has(role.id))
}
