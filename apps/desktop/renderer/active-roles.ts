import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'

type RoleState = Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness'>

/** 已删除（归档）的角色只为历史记录保留；角色列表和各类选择里不再出现。 */
export const activeRoles = (state: RoleState): RoleVersion[] => {
  const archived = new Set(
    state.roleReadiness.filter((item) => item.archivedAt).map((item) => item.roleId),
  )
  return latestVersions(state.roles).filter((role) => !archived.has(role.id))
}

/** 角色保存后就能用，只有手动停用才不可选；是否可执行仍由内核在启动时核对。 */
export const roleDisabled = (
  state: Pick<WorkspaceSnapshot, 'roleReadiness'>,
  role: Pick<RoleVersion, 'id'>,
): boolean => state.roleReadiness.some((item) => item.roleId === role.id && !item.enabled)

/**
 * 对话里可选的角色。内置角色只代表“直接用某个 CLI”，由输入框的 CLI 选择承担，不再单独列出。
 */
export const selectableRoles = (state: RoleState): RoleVersion[] =>
  activeRoles(state).filter((role) => !role.builtin && !roleDisabled(state, role))
