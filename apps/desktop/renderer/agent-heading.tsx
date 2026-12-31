import type { ReactNode } from 'react'
import type { Run } from '@linepin/agent-team-kernel/protocol'
import { cliDisplayName } from './default-executors'
import { RoleAvatar } from './avatar'

/** 回复的署名行：头像与执行者名称。内置执行者的名称就是 CLI 名称，不重复显示。 */
export const AgentHeading = ({ run, children }: { run: Run; children?: ReactNode }) => (
  <h3>
    <RoleAvatar role={run.roleSnapshot} size="sm" />
    {run.roleSnapshot.name}
    {!run.roleSnapshot.builtin && (
      <small className="muted">{cliDisplayName[run.roleSnapshot.cli]}</small>
    )}
    {children}
  </h3>
)
