import type { ElectronApplication } from 'playwright'

type Handler = (event: unknown, input: unknown) => Promise<unknown>
interface FakeSnapshot {
  roles: { id: string }[]
  runs: { roleSnapshot: { id: string } }[]
  tasks: { id: string }[]
}

/**
 * 新内核不再产生试运行。这里只在窗口读到的快照上叠加一条升级前的成功记录和一条状态未知的记录，
 * 用于核对历史入口；不写数据库，也不证明旧数据库迁移（迁移由内核测试覆盖）。
 */
export const overlayLegacyTrials = async (application: ElectronApplication, roleId: string) => {
  await application.evaluate('globalThis.__name = (value) => value')
  await application.evaluate(({ ipcMain }, id) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })
      ._invokeHandlers
    const original = handlers.get('workflow:snapshot')
    if (!original) throw new Error('SNAPSHOT_HANDLER_REQUIRED')
    const ids = [1, 2].map(() => ({ task: crypto.randomUUID(), run: crypto.randomUUID() }))
    ipcMain.removeHandler('workflow:snapshot')
    ipcMain.handle('workflow:snapshot', async (event, raw) => {
      const state = (await original(event, raw)) as FakeSnapshot
      const run = state.runs.find((item) => item.roleSnapshot.id === id)!
      const task = state.tasks[0]!
      const legacy = ids.map((item, index) => ({
        ...run,
        id: item.run,
        taskId: item.task,
        attempt: 1,
        purpose: 'role_trial',
        status: index ? 'stopping' : 'succeeded',
        processState: index ? 'uncertain' : 'confirmed_ended',
      }))
      const tasks = ids.map((item) => ({ ...task, id: item.task, purpose: 'role_trial' }))
      return { ...state, runs: [...state.runs, ...legacy], tasks: [...state.tasks, ...tasks] }
    })
  }, roleId)
}
