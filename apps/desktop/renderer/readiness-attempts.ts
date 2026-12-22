import type {
  BusinessCommand,
  RoleVersion,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { readinessStep } from './default-executors'
import { roleHasActiveTrial, roleReadiness } from './role-card-view'

type ReadinessView = Pick<WorkspaceSnapshot, 'roles' | 'roleReadiness' | 'runs'>
export type ReadinessCommand = Extract<BusinessCommand, { type: 'role.trial' | 'role.setEnabled' }>
type AttemptResult = 'accepted' | 'blocked' | 'uncertain' | 'rejected'

export interface ReadinessAttempt {
  /** 角色版本、步骤与就绪版本；任一变化都是新的一步，不受旧结果影响。 */
  readonly basis: string
  readonly command: ReadinessCommand
  /** 结果不明时用同一命令和键再问内核；内核按键返回原回执，不会产生第二次试运行。 */
  readonly key: string
  phase: 'sending' | AttemptResult
  sends: number
  settledOn?: ReadinessView | undefined
}

export interface ReadinessPort {
  send: (command: ReadinessCommand, key: string) => Promise<unknown>
  report: (message: string) => void
}

/** 结果不明时最多用同一命令键提交三次，仍不明则停下交给所有者。 */
const maximumSends = 3

const temporaryRefusal =
  /\b(?:ROLE_TRIAL_ACTIVE|MAINTENANCE_BUSY|BACKUP_RESTART_REQUIRED|KERNEL_STOPPED)\b/
const unknownResult = /\b(?:COMMAND_RESULT_UNCERTAIN|INTERNAL_ERROR)\b/
const stableCode = /\b[A-Z]+(?:_[A-Z]+)+\b/

/** 只有内核稳定错误码才证明命令没有执行；超时、断线等无错误码的失败一律按结果不明处理。 */
export const refusalKind = (message: string): Exclude<AttemptResult, 'accepted'> => {
  if (temporaryRefusal.test(message)) return 'blocked'
  if (unknownResult.test(message) || !stableCode.test(message)) return 'uncertain'
  return 'rejected'
}

/**
 * 本窗口的就绪提交记录，每个角色同时只有一次提交在途。
 * 常驻推进与对话里的“试运行并启用”共用它，避免对同一版本各提交一次。
 * 这里只决定“要不要再问内核”，试运行与启用是否成立始终以内核快照和回执为准。
 */
export class ReadinessAttempts {
  private readonly slots = new Map<string, ReadinessAttempt>()
  private latest: ReadinessView | undefined

  next(state: ReadinessView, role: RoleVersion, projectId: string): ReadinessAttempt | undefined {
    this.latest = state
    const command = readinessCommand(state, role, projectId)
    const previous = this.slots.get(role.id)
    if (!command || previous?.phase === 'sending') return undefined
    const basis = attemptBasis(state, role, command)
    if (previous?.basis !== basis) return this.open(role.id, basis, command)
    // 等到结果之后的新快照仍停在同一步，才说明确实需要再推进一次。
    if (previous.settledOn === state) return undefined
    if (previous.phase === 'blocked') return this.open(role.id, basis, command)
    return previous.phase === 'uncertain' ? this.resend(previous) : undefined
  }

  settle(attempt: ReadinessAttempt, result: AttemptResult): AttemptResult {
    const exhausted = result === 'uncertain' && attempt.sends >= maximumSends
    attempt.phase = exhausted ? 'rejected' : result
    attempt.settledOn = this.latest
    return attempt.phase
  }

  /** 内核明确拒绝后停在原处；界面据此重新给出按钮，由所有者决定是否再试。 */
  parked(state: ReadinessView, role: RoleVersion): boolean {
    const slot = this.slots.get(role.id)
    return slot?.phase === 'rejected' && slot.basis.startsWith(versionBasis(state, role))
  }

  /** 所有者再次点击才解除停留；在途或结果不明的提交不能借此绕过对账。 */
  release(roleId: string): void {
    if (this.slots.get(roleId)?.phase === 'rejected') this.slots.delete(roleId)
  }

  private open(roleId: string, basis: string, command: ReadinessCommand): ReadinessAttempt {
    const attempt: ReadinessAttempt = {
      basis,
      command,
      key: crypto.randomUUID(),
      phase: 'sending',
      sends: 1,
    }
    this.slots.set(roleId, attempt)
    return attempt
  }

  private resend(attempt: ReadinessAttempt): ReadinessAttempt {
    attempt.phase = 'sending'
    attempt.sends++
    return attempt
  }
}

/** 提交一次并记录结果；临时阻断与待对账保持安静，只有停下来时才提示所有者。 */
export const submitReadiness = async (
  attempts: ReadinessAttempts,
  attempt: ReadinessAttempt,
  port: ReadinessPort,
): Promise<void> => {
  try {
    await port.send(attempt.command, attempt.key)
    attempts.settle(attempt, 'accepted')
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : '操作未完成'
    if (attempts.settle(attempt, refusalKind(message)) === 'rejected') port.report(message)
  }
}

const versionBasis = (state: ReadinessView, role: RoleVersion) =>
  `${role.id}@${role.version}#${roleReadiness(state, role)?.version ?? 0}:`

const attemptBasis = (state: ReadinessView, role: RoleVersion, command: ReadinessCommand) =>
  versionBasis(state, role) + command.type

const readinessCommand = (
  state: ReadinessView,
  role: RoleVersion,
  projectId: string,
): ReadinessCommand | undefined => {
  const step = readinessStep(state, role)
  // 旧版本的试运行还没结束时先等待；内核同一角色只允许一次在途试运行。
  if (step === 'trial' && !roleHasActiveTrial(state, role.id))
    return {
      type: 'role.trial',
      roleId: role.id,
      expectedRoleVersion: role.version,
      projectId,
    }
  if (step !== 'enable') return undefined
  return {
    type: 'role.setEnabled',
    roleId: role.id,
    expectedRoleVersion: role.version,
    expectedReadinessVersion: roleReadiness(state, role)?.version ?? 0,
    enabled: true,
  }
}
