import type { ElectronApplication } from 'playwright'

type Handler = (event: unknown, input: unknown) => Promise<unknown>
interface FakeTrial {
  id: string
  roleId: string
  version: number
  outcome: 'running' | 'succeeded' | 'failed'
}
interface Stub {
  trials: FakeTrial[]
  enabled: { roleId: string; version: number }[]
  preflights: unknown[]
  starts: unknown[]
}
interface FakeSnapshot {
  roles: { id: string; version: number }[]
  runs: unknown[]
  projects: { id: string }[]
  roleReadiness: { roleId: string; roleVersion: number; version: number }[]
}

/**
 * 只替换试运行、启用与启动这几条会调用真实 CLI 的通道，并把结果叠加到真实快照上；
 * 角色与任务的保存、版本和预检意图校验仍由真实内核完成。不作为真实试运行的证明。
 */
export const stubRoleTrials = async (application: ElectronApplication) => {
  // tsx 会给具名函数插入 __name 调用；这段代码序列化到主进程后需要同名占位。
  await application.evaluate('globalThis.__name = (value) => value')
  await application.evaluate(({ ipcMain }) => {
    const scope = globalThis as typeof globalThis & { __trialStub?: Stub }
    const stub: Stub = (scope.__trialStub = { trials: [], enabled: [], preflights: [], starts: [] })
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })
      ._invokeHandlers
    const replace = (name: string, wrap: (original: Handler) => Handler) => {
      const channel = `workflow:${name}`
      const original = handlers.get(channel)
      if (!original) throw new Error(`HANDLER_REQUIRED ${channel}`)
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, wrap(original))
    }
    const uuid = () => crypto.randomUUID()
    const latest = (roleId: string) => stub.trials.filter((item) => item.roleId === roleId).at(-1)
    replace('trialRole', () => async (_event, raw) => {
      const { input } = raw as { input: { roleId: string; expectedRoleVersion: number } }
      if (latest(input.roleId)?.outcome === 'running')
        throw new Error('ROLE_TRIAL_ACTIVE: 该角色已有在途或状态待确认的试运行')
      const trial = {
        id: uuid(),
        roleId: input.roleId,
        version: input.expectedRoleVersion,
        outcome: 'running' as const,
      }
      stub.trials.push(trial)
      return { id: trial.id }
    })
    replace('setRoleEnabled', () => async (_event, raw) => {
      const { input } = raw as { input: { roleId: string; expectedRoleVersion: number } }
      stub.enabled.push({ roleId: input.roleId, version: input.expectedRoleVersion })
      return { id: input.roleId }
    })
    replace('startRun', () => async (_event, raw) => {
      stub.starts.push((raw as { input: unknown }).input)
      return { id: uuid() }
    })
    replace('preflight', (original) => async (event, raw) => {
      stub.preflights.push(raw)
      const result = (await original(event, raw)) as { checks: { code: string }[] }
      const pending = result.checks.some((check) => check.code === 'ROLE_NOT_READY')
      if (!pending || !stub.enabled.length) return result
      return { ...result, canStart: true, configurationFingerprint: 'a'.repeat(64), checks: [] }
    })
    replace('snapshot', (original) => async (event, raw) => {
      const state = (await original(event, raw)) as FakeSnapshot
      const now = new Date().toISOString()
      const runs = stub.trials.map((trial) => ({
        id: trial.id,
        version: 1,
        purpose: 'role_trial',
        taskId: trial.id,
        projectId: state.projects[0]!.id,
        attempt: 1,
        retryOfRunId: null,
        status: trial.outcome,
        roleSnapshot: state.roles.find(
          (role) => role.id === trial.roleId && role.version === trial.version,
        ),
        baselineCommit: 'a'.repeat(40),
        goalSnapshot: '试运行夹具',
        acceptanceSnapshot: '试运行夹具',
        feedbackSnapshot: '',
        executionBranch: 'fixture',
        workDirectory: 'fixture',
        createdAt: now,
        startedAt: now,
        endedAt: trial.outcome === 'running' ? null : now,
        failureCode: null,
        processState: trial.outcome === 'running' ? 'active' : 'confirmed_ended',
      }))
      const roleReadiness = state.roleReadiness.map((item) => {
        const trial = latest(item.roleId)
        if (trial?.version !== item.roleVersion) return item
        const enabled = stub.enabled.some(
          (entry) => entry.roleId === item.roleId && entry.version === item.roleVersion,
        )
        const passed = trial.outcome === 'succeeded'
        return {
          ...item,
          version: item.version + (trial.outcome === 'running' ? 1 : enabled ? 3 : 2),
          state: trial.outcome === 'running' ? 'trial_running' : passed ? 'ready' : 'draft',
          enabled,
          latestTrialRunId: trial.id,
        }
      })
      return { ...state, runs: [...state.runs, ...runs], roleReadiness }
    })
  })
}

export const trialStub = (application: ElectronApplication): Promise<Stub> =>
  application.evaluate(() => (globalThis as typeof globalThis & { __trialStub: Stub }).__trialStub)

export const finishTrial = (
  application: ElectronApplication,
  outcome: 'succeeded' | 'failed' = 'succeeded',
) =>
  application.evaluate((_electron, value) => {
    const stub = (globalThis as typeof globalThis & { __trialStub: Stub }).__trialStub
    const running = stub.trials.find((item) => item.outcome === 'running')
    if (!running) throw new Error('RUNNING_TRIAL_REQUIRED')
    running.outcome = value
  }, outcome)

/** 等到条件成立；超时抛出最后一次记录，便于定位是漏提交还是重复提交。 */
export const waitTrialStub = async (
  application: ElectronApplication,
  predicate: (stub: Stub) => boolean,
): Promise<Stub> => {
  const deadline = Date.now() + 10000
  let current = await trialStub(application)
  while (!predicate(current)) {
    if (Date.now() > deadline) throw new Error(`TRIAL_STUB_TIMEOUT ${JSON.stringify(current)}`)
    await new Promise((resolve) => setTimeout(resolve, 50))
    current = await trialStub(application)
  }
  return current
}
