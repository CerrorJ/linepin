export type ExecutorCli = 'claude' | 'codex'
export const executorClis: ExecutorCli[] = ['claude', 'codex']
export const cliDisplayName: Record<ExecutorCli, string> = { claude: 'Claude Code', codex: 'Codex' }
