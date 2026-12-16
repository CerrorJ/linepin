import type {
  RoleReadiness,
  RoleVersion,
  Run,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'

export type ExecutorCli = 'claude' | 'codex'
export const executorClis: ExecutorCli[] = ['claude', 'codex']
export const cliDisplayName: Record<ExecutorCli, string> = { claude: 'Claude Code', codex: 'Codex' }

type ReadinessView = Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness' | 'runs'>

export const enabledRoles = (state: Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness'>) =>
  latestVersions(state.roles).filter((role) =>
    state.roleReadiness.some(
      (item) => item.roleId === role.id && item.roleVersion === role.version && item.enabled,
    ),
  )

export type ReadinessStep = 'trial' | 'running' | 'enable' | 'ready' | 'failed'

/**
 * 方案A的就绪推进：未试运行→试运行；试运行通过→启用；已启用→就绪。
 * 只读快照计算下一步，真正的版本校验与试运行证明仍由内核完成。
 */
export const readinessStep = (state: ReadinessView, role: RoleVersion): ReadinessStep => {
  const readiness = state.roleReadiness.find(
    (item) => item.roleId === role.id && item.roleVersion === role.version,
  )
  if (!readiness) return 'trial'
  if (readiness.enabled) return 'ready'
  const trial = state.runs.find((run) => run.id === readiness.latestTrialRunId)
  return trial ? trialStep(trial, readiness.state) : stateStep[readiness.state]
}

const stateStep: Record<RoleReadiness['state'], ReadinessStep> = {
  draft: 'trial',
  trial_running: 'running',
  ready: 'enable',
  disabled: 'failed',
}

const trialStep = (trial: Run, state: RoleReadiness['state']): ReadinessStep => {
  if (trial.processState !== 'confirmed_ended' || state === 'trial_running') return 'running'
  if (state === 'ready' || trial.status === 'succeeded') return 'enable'
  return 'failed'
}
