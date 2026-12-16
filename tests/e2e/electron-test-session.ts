import type { ElectronApplication } from 'playwright'
import { observeLifecycle } from './lifecycle-evidence'
import { releaseInspectorOnQuit } from './inspector-teardown'

/** 仅测试入口装配调试传输；启动期配置失败也必须尝试正常关闭并保留失败。 */
export const prepareElectronTest = async (application: ElectronApplication) => {
  try {
    if (process.platform === 'win32' && process.env.WEFTPILOT_E2E_RELEASE_INSPECTOR !== '0')
      await releaseInspectorOnQuit(application)
    if (process.env.WEFTPILOT_E2E_LIFECYCLE === '1') await observeLifecycle(application)
    await disableAutoTrial(application)
    return application
  } catch (error) {
    console.error('WEFTPILOT_E2E_LIFECYCLE_SETUP_FAILED')
    await application.close().catch(() => {
      console.error('WEFTPILOT_E2E_LIFECYCLE_SETUP_CLEANUP_FAILED')
    })
    throw error
  }
}

/**
 * 方案A默认在保存角色后真实试运行；默认E2E关闭它，避免通过界面保存角色时意外调用真实模型。
 * 需要验证自动试运行的真实CLI测试设置 LINEPIN_E2E_AUTO_TRIAL=1。
 */
const disableAutoTrial = async (application: ElectronApplication) => {
  if (process.env.LINEPIN_E2E_AUTO_TRIAL === '1') return
  const page = await application.firstWindow()
  await page.evaluate(() => localStorage.setItem('linepin.role-auto-trial', 'off'))
}
