import type { RoleVersion } from '@weftpilot/agent-team-kernel/protocol'

type Cli = RoleVersion['cli']
export const cliNames: Record<Cli, string> = { claude: 'Claude Code', codex: 'Codex' }

export const CliIdentity = ({ cli }: { cli: Cli }) => (
  <span className="cli-identity" data-cli={cli}>
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      {cli === 'claude' ? (
        <path
          d="M5.5 3.5 2 8l3.5 4.5m5-9L14 8l-3.5 4.5M9 4.5l-2 7"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M3.25 4.75 6.5 8l-3.25 3.25m5.25 0h4.25"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
    {cliNames[cli]}
  </span>
)
