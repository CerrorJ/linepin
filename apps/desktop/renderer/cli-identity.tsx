import type { ExecutorCli as Cli } from './default-executors'
import { CliAvatar } from './avatar'

export const cliNames: Record<Cli, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  agy: 'Antigravity',
}

export const CliIdentity = ({ cli }: { cli: Cli }) => (
  <span className="cli-identity" data-cli={cli}>
    <CliAvatar cli={cli} size="sm" />
    {cliNames[cli]}
  </span>
)
