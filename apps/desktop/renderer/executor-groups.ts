import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'

/** 个人角色只列一次。团队在独立分组中代表整套分工，不再用团队名给个人分组。 */
export const executorGroups = (roles: RoleVersion[]) =>
  [
    {
      label: '内置',
      roles: roles.filter((role) => role.builtin).sort((a, b) => a.cli.localeCompare(b.cli)),
    },
    { label: '自定义角色', roles: roles.filter((role) => !role.builtin) },
  ].filter((group) => group.roles.length)
