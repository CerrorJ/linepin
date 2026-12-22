import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import {
  ReadinessAttempts,
  refusalKind,
  submitReadiness,
  type ReadinessCommand,
} from '../apps/desktop/renderer/readiness-attempts'
import {
  autoReadinessKeys,
  requestAutoReadiness,
  settleAutoReadiness,
  settleRoleSave,
  settledReadinessKeys,
} from '../apps/desktop/renderer/role-auto-trial'
import { deferred } from './helpers/deferred'

const roleId = randomUUID()
const projectId = randomUUID()
const roleAt = (version: number) => ({ id: roleId, version }) as RoleVersion

interface TrialView {
  version: number
  status: 'running' | 'succeeded' | 'failed'
}

/** 每次调用都返回新对象，对应窗口每次轮询得到的新快照。 */
const view = (input: { role: number; readiness?: object; trials?: TrialView[] }) => {
  const runs = (input.trials ?? []).map((trial) => ({
    id: `trial-${trial.version}`,
    purpose: 'role_trial',
    status: trial.status,
    processState: trial.status === 'running' ? 'active' : 'confirmed_ended',
    roleSnapshot: roleAt(trial.version),
  }))
  const readiness = {
    roleId,
    roleVersion: input.role,
    version: input.role,
    state: 'draft',
    enabled: false,
    latestTrialRunId: null,
    ...input.readiness,
  }
  return {
    roles: Array.from({ length: input.role }, (_, index) => roleAt(index + 1)),
    roleReadiness: [readiness],
    runs,
  } as unknown as WorkspaceSnapshot
}

const recorder = (results: (string | undefined)[]) => {
  const sent: { command: ReadinessCommand; key: string }[] = []
  const reports: string[] = []
  return {
    sent,
    reports,
    send: async (command: ReadinessCommand, key: string) => {
      sent.push({ command, key })
      const message = results.shift()
      if (message) throw new Error(message)
    },
    report: (message: string) => reports.push(message),
  }
}

const pass = async (
  attempts: ReadinessAttempts,
  state: WorkspaceSnapshot,
  port: ReturnType<typeof recorder>,
) => {
  const attempt = attempts.next(state, state.roles.at(-1)!, projectId)
  if (attempt) await submitReadiness(attempts, attempt, port)
}

beforeEach(() => settleAutoReadiness([...autoReadinessKeys()]))

test('v1 试运行未结束时 v2 等待，结束后恰好试运行一次', async () => {
  const attempts = new ReadinessAttempts()
  const port = recorder([])
  await pass(attempts, view({ role: 1 }), port)
  await pass(attempts, view({ role: 2, trials: [{ version: 1, status: 'running' }] }), port)
  assert.equal(port.sent.length, 1)
  for (let poll = 0; poll < 3; poll++)
    await pass(attempts, view({ role: 2, trials: [{ version: 1, status: 'failed' }] }), port)
  assert.deepEqual(
    port.sent.map(({ command }) => command.expectedRoleVersion),
    [1, 2],
  )
})

test('快照落后时内核拒绝重叠试运行：不打扰所有者，下一份快照解除后再推进一次', async () => {
  const attempts = new ReadinessAttempts()
  const port = recorder(['ROLE_TRIAL_ACTIVE: 该角色已有在途或状态待确认的试运行'])
  const stale = view({ role: 2 })
  await pass(attempts, stale, port)
  await pass(attempts, stale, port)
  await pass(attempts, view({ role: 2, trials: [{ version: 1, status: 'running' }] }), port)
  assert.equal(port.sent.length, 1)
  assert.deepEqual(port.reports, [])
  await pass(attempts, view({ role: 2, trials: [{ version: 1, status: 'succeeded' }] }), port)
  await pass(attempts, view({ role: 2, trials: [{ version: 1, status: 'succeeded' }] }), port)
  assert.equal(port.sent.length, 2)
  assert.notEqual(port.sent[0]!.key, port.sent[1]!.key)
})

test('回执延迟期间不重复提交，成功后同一版本不再提交', async () => {
  const attempts = new ReadinessAttempts()
  const receipt = deferred<void>()
  const attempt = attempts.next(view({ role: 1 }), roleAt(1), projectId)!
  const settled = submitReadiness(attempts, attempt, {
    send: () => receipt.promise,
    report: assert.fail,
  })
  assert.equal(attempts.next(view({ role: 1 }), roleAt(1), projectId), undefined)
  assert.equal(attempts.next(view({ role: 2 }), roleAt(2), projectId), undefined)
  receipt.resolve()
  await settled
  assert.equal(attempts.next(view({ role: 1 }), roleAt(1), projectId), undefined)
})

test('结果不明先看新快照：已提交则不重发，未提交才用原命令键再问，且有次数上限', async () => {
  const lost = '内核响应超时，执行状态待确认'
  const landed = new ReadinessAttempts()
  const once = recorder([lost])
  await pass(landed, view({ role: 1 }), once)
  const running = { state: 'trial_running', version: 2, latestTrialRunId: 'trial-1' }
  await pass(
    landed,
    view({ role: 1, readiness: running, trials: [{ version: 1, status: 'running' }] }),
    once,
  )
  assert.equal(once.sent.length, 1)

  const missing = new ReadinessAttempts()
  const port = recorder([lost, lost, lost, lost])
  for (let poll = 0; poll < 6; poll++) await pass(missing, view({ role: 1 }), port)
  assert.equal(port.sent.length, 3)
  assert.equal(new Set(port.sent.map(({ key }) => key)).size, 1)
  assert.deepEqual(port.reports, [lost])
})

test('明确拒绝或试运行失败停在原处；所有者再次点击后才重新提交', async () => {
  const attempts = new ReadinessAttempts()
  const port = recorder(['GIT_DIRTY: 仓库存在未提交改动'])
  await pass(attempts, view({ role: 1 }), port)
  await pass(attempts, view({ role: 1 }), port)
  assert.equal(port.sent.length, 1)
  assert.equal(port.reports.length, 1)
  assert.equal(attempts.parked(view({ role: 1 }), roleAt(1)), true)
  assert.equal(attempts.parked(view({ role: 2 }), roleAt(2)), false)
  attempts.release(roleId)
  await pass(attempts, view({ role: 1 }), port)
  assert.equal(port.sent.length, 2)
  const failed = { version: 3, latestTrialRunId: 'trial-1' }
  await pass(
    attempts,
    view({ role: 1, readiness: failed, trials: [{ version: 1, status: 'failed' }] }),
    port,
  )
  assert.equal(port.sent.length, 2)
})

test('试运行通过后只启用一次，并带上快照中的就绪版本', async () => {
  const attempts = new ReadinessAttempts()
  const port = recorder([])
  const passed = { state: 'ready', version: 5, latestTrialRunId: 'trial-1' }
  const state = () =>
    view({ role: 1, readiness: passed, trials: [{ version: 1, status: 'succeeded' }] })
  await pass(attempts, state(), port)
  await pass(attempts, state(), port)
  assert.deepEqual(
    port.sent.map(({ command }) => command),
    [
      {
        type: 'role.setEnabled',
        roleId,
        expectedRoleVersion: 1,
        expectedReadinessVersion: 5,
        enabled: true,
      },
    ],
  )
})

test('只有稳定错误码证明命令未执行；无错误码、内部错误与回执异常都算结果不明', () => {
  const wrapped = (text: string) =>
    `Error invoking remote method 'workflow:trialRole': Error: ${text}`
  assert.equal(refusalKind(wrapped('ROLE_TRIAL_ACTIVE: 在途')), 'blocked')
  assert.equal(refusalKind(wrapped('MAINTENANCE_BUSY')), 'blocked')
  assert.equal(refusalKind(wrapped('STATE_UNCERTAIN: 旧执行状态待确认')), 'rejected')
  assert.equal(refusalKind(wrapped('INTERNAL_ERROR: 操作未完成')), 'uncertain')
  assert.equal(refusalKind('COMMAND_RESULT_UNCERTAIN'), 'uncertain')
  assert.equal(refusalKind(wrapped('内核连接已中断，状态待确认')), 'uncertain')
})

test('保存回执迟到且编辑器已离开：仍登记确切版本，但不收尾旧编辑器的草稿', async () => {
  const receipt = deferred<{ id: string } | undefined>()
  let current = true
  const consumed: unknown[] = []
  const saving = settleRoleSave({
    submit: () => receipt.promise,
    version: 2,
    editorCurrent: () => current,
    consume: (saved) => consumed.push(saved),
  })
  current = false
  assert.deepEqual(autoReadinessKeys(), [])
  receipt.resolve({ id: roleId })
  await saving
  assert.deepEqual(autoReadinessKeys(), [`${roleId}@2`])
  assert.deepEqual(consumed, [])
})

test('保存未得到回执时不登记；编辑器仍在时登记并收尾', async () => {
  const consumed: unknown[] = []
  const save = (receipt: { id: string } | undefined) =>
    settleRoleSave({
      submit: async () => receipt,
      version: 1,
      editorCurrent: () => true,
      consume: (saved) => consumed.push(saved),
    })
  await save(undefined)
  assert.deepEqual(autoReadinessKeys(), [])
  await save({ id: roleId })
  assert.deepEqual(consumed, [{ id: roleId, version: 1 }])
  assert.deepEqual(autoReadinessKeys(), [`${roleId}@1`])
})

test('登记早于快照时保留等待；被新版本取代、已删除、已启用或失败后移除', () => {
  requestAutoReadiness(roleId, 2)
  const keys = autoReadinessKeys()
  assert.deepEqual(settledReadinessKeys(view({ role: 1 }), keys), [])
  assert.deepEqual(settledReadinessKeys({ roles: [], roleReadiness: [], runs: [] }, keys), [])
  assert.deepEqual(settledReadinessKeys(view({ role: 2 }), keys), [])
  assert.deepEqual(settledReadinessKeys(view({ role: 3 }), keys), keys)
  const archived = view({ role: 2, readiness: { archivedAt: new Date().toISOString() } })
  assert.deepEqual(settledReadinessKeys(archived, keys), keys)
  const enabled = view({ role: 2, readiness: { state: 'ready', enabled: true } })
  assert.deepEqual(settledReadinessKeys(enabled, keys), keys)
})
