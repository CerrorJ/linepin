import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { CliGlyph } from './cli-glyph'
import type { ExecutorCli } from './default-executors'
import './avatar.css'

type AvatarSize = 'md' | 'sm'
const toneCount = 6

/** 色调由稳定 ID 决定：改名不变色，重启后也一致；不承载状态含义。 */
const avatarTone = (id: string) =>
  Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % toneCount

/** 内置执行者就是 CLI 本身，显示 CLI 字形；自定义角色显示名称首字。 */
export const RoleAvatar = ({
  role,
  size = 'md',
}: {
  role: Pick<RoleVersion, 'id' | 'name' | 'builtin'> | undefined
  size?: AvatarSize
}) => {
  if (role?.builtin) return <CliAvatar cli={role.builtin} size={size} />
  return (
    <span
      className="avatar"
      data-size={size}
      data-tone={role ? avatarTone(role.id) : undefined}
      aria-hidden="true"
    >
      {role ? Array.from(role.name)[0] : '—'}
    </span>
  )
}

export const CliAvatar = ({ cli, size = 'md' }: { cli: ExecutorCli; size?: AvatarSize }) => (
  <span className="avatar" data-size={size} data-cli={cli} aria-hidden="true">
    <CliGlyph cli={cli} size={size === 'sm' ? 12 : 18} />
  </span>
)
