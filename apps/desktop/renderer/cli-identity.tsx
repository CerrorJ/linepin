import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { CliAvatar } from './avatar'

type Cli = RoleVersion['cli']
export const cliNames: Record<Cli, string> = { claude: 'Claude Code', codex: 'Codex' }

export const CliIdentity = ({ cli }: { cli: Cli }) => (
  <span className="cli-identity" data-cli={cli}>
    <CliAvatar cli={cli} size="sm" />
    {cliNames[cli]}
  </span>
)
