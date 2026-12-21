import type { ElectronApplication } from 'playwright'
import { observeLifecycle } from './lifecycle-evidence'
import { releaseInspectorOnQuit } from './inspector-teardown'

/** 调试端口可连接时应用可能仍在启动。首个应用文档及 preload 就绪后再访问主进程。 */
export const prepareElectronTest = async (
  application: ElectronApplication,
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
) => {
  let phase = 'first-window'
  try {
    const page = await application.firstWindow({ timeout: 15_000 })
    phase = 'desktop-bridge'
    await page.waitForFunction(
      () =>
        location.protocol === 'file:' && typeof window.weftpilot?.workflow.snapshot === 'function',
      undefined,
      { timeout: 15_000 },
    )
    phase = 'inspector'
    if (platform === 'win32' && env.WEFTPILOT_E2E_RELEASE_INSPECTOR !== '0')
      await releaseInspectorOnQuit(application)
    phase = 'lifecycle'
    if (env.WEFTPILOT_E2E_LIFECYCLE === '1') await observeLifecycle(application)
    phase = 'preferences'
    // 受控用例不发起真实试运行，也不让开发机已装 CLI 改变执行者列表。
    await page.evaluate(
      ({ autoTrial, builtin }) => {
        if (!autoTrial) localStorage.setItem('linepin.role-auto-trial', 'off')
        if (!builtin) localStorage.setItem('linepin.builtin-executors', 'off')
      },
      {
        autoTrial: env.LINEPIN_E2E_AUTO_TRIAL === '1',
        builtin: env.LINEPIN_E2E_BUILTIN === '1',
      },
    )
    return application
  } catch (error) {
    const { exitCode, signalCode } = application.process()
    console.error(
      'WEFTPILOT_E2E_LIFECYCLE_SETUP_FAILED',
      JSON.stringify({ phase, exitCode, signalCode }),
    )
    await application.close().catch(() => {
      console.error('WEFTPILOT_E2E_LIFECYCLE_SETUP_CLEANUP_FAILED')
    })
    throw error
  }
}
