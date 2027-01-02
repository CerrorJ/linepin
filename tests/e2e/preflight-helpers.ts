import type { Page } from 'playwright'

/**
 * 发送即执行：等待原位检查与启动结束。检查不通过会出现“暂时无法开始”卡片，
 * 此时抛错而不是把阻塞当作已启动；不会绕过任何阻塞项。
 */
export const confirmPreflight = async (page: Page) => {
  const blocked = page.getByRole('region', { name: /^(暂时无法开始|Cannot start yet)$/ })
  const progress = page.locator('.inline-launch-progress')
  await progress.waitFor({ state: 'detached', timeout: 60000 })
  if (!(await blocked.count())) return
  // 展开明细，报错里要能看到是哪一项拦住的。
  await blocked.locator('details').evaluateAll((items: HTMLDetailsElement[]) => {
    for (const item of items) item.open = true
  })
  throw new Error(`PREFLIGHT_BLOCKED: ${await blocked.innerText()}`)
}

/** 对未自动启动的任务（取消过或从其他入口创建）显式开始或重新执行，再等待原位检查。 */
export const startExecution = async (page: Page) => {
  const button = page.locator('.composer-actions').getByRole('button', {
    name: /^(开始执行|重新执行|带上补充继续|Start|Run again|Continue with your notes)$/,
  })
  if (await button.count()) await button.click()
  await confirmPreflight(page)
}
