import type { RoleVersion, TeamVersion } from '@linepin/agent-team-kernel/protocol'

export interface ExecutorGroup {
  kind: 'builtin' | 'team' | 'other'
  teamName?: string
  roles: RoleVersion[]
}

const builtinOrder = { claude: 0, codex: 1 } as const

/**
 * 新对话的执行者分组：内置执行者在前（Claude Code 默认选中），再按团队列出成员，最后是其他自建角色。
 * 每位角色只出现一次：内置执行者只在“内置”组，属于多个团队的角色只出现在第一个团队里。
 */
export const executorGroups = (roles: RoleVersion[], teams: TeamVersion[]): ExecutorGroup[] => {
  const builtins = roles
    .filter((role) => role.builtin)
    .sort((a, b) => builtinOrder[a.cli] - builtinOrder[b.cli])
  const placed = new Set(builtins.map((role) => role.id))
  const groups: ExecutorGroup[] = builtins.length ? [{ kind: 'builtin', roles: builtins }] : []
  for (const team of [...teams].sort((a, b) => a.name.localeCompare(b.name))) {
    const members = roles.filter((role) => team.roleIds.includes(role.id) && !placed.has(role.id))
    members.forEach((role) => placed.add(role.id))
    if (members.length) groups.push({ kind: 'team', teamName: team.name, roles: members })
  }
  const others = roles.filter((role) => !placed.has(role.id))
  if (others.length) groups.push({ kind: 'other', roles: others })
  return groups
}
