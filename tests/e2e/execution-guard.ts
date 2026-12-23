import type { ElectronApplication } from 'playwright'

type Handler = (event: unknown, input: unknown) => Promise<unknown>
interface Preflight {
  canStart: boolean
  configurationFingerprint: string | null
  checks: unknown[]
}

/**
 * 角色保存即可用，“发送”会直接调用本机 CLI。受控用例必须在最后一步拦住：
 * 真实预检照常执行，通过后追加一个阻塞项；启动命令一律拒绝，不伪造已启动。
 */
export const holdExecution = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    const handlers = (ipcMain as unknown as { _invokeHandlers: Map<string, Handler> })
      ._invokeHandlers
    const original = handlers.get('workflow:preflight')
    if (!original) throw new Error('PREFLIGHT_HANDLER_REQUIRED')
    ipcMain.removeHandler('workflow:preflight')
    ipcMain.handle('workflow:preflight', async (event, raw: unknown) => {
      const result = (await original(event, raw)) as Preflight
      if (!result.canStart) return result
      const held = { id: 'test-hold', state: 'blocked', code: 'TEST_EXECUTION_HELD' }
      return {
        ...result,
        canStart: false,
        configurationFingerprint: null,
        checks: [...result.checks, held],
      }
    })
    for (const name of ['startRun', 'retryRun', 'startTeam', 'runSchedule']) {
      const channel = `workflow:${name}`
      if (!handlers.has(channel)) throw new Error(`HANDLER_REQUIRED ${channel}`)
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, () => {
        throw new Error('TEST_EXECUTION_HELD: 受控用例不启动 CLI')
      })
    }
  })
