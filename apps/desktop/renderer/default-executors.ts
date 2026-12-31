export type ExecutorCli = 'claude' | 'codex' | 'agy'
export const executorClis: ExecutorCli[] = ['claude', 'codex', 'agy']
export const cliDisplayName: Record<ExecutorCli, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  agy: 'Antigravity',
}
