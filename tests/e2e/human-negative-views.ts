import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { openHumanPage } from './navigation-helpers'
import { snapshot } from './workflow-helpers'

/** 拒绝/过期仍提醒失败，停止不再提醒；所有入口只读投影同一UUID。 */
export const assertNegativeViews = async (page: Page, taskIds: string[]) => {
  const before = await snapshot(page)
  await openHumanPage(page)
  // 已处理的请求与失败的任务可能指向同一对话，这里只核对待处理事项。
  const history = page.getByRole('checkbox', {
    name: /^(包含已处理记录|Include resolved requests)$/,
  })
  if (await history.isChecked()) await history.uncheck()
  for (const [index, taskId] of taskIds.entries()) {
    const card = page.locator(`[data-attention-task="${taskId}"]`)
    if (index === 2) assert.equal(await card.count(), 0)
    else {
      await card.waitFor()
      await card
        .locator('.task-status')
        .filter({ hasText: /^(失败|Failed)$/ })
        .waitFor()
    }
  }
  // 拒绝与过期在侧栏是红色“上次执行未成功”，主动停止不提醒（灰色未开始）。
  for (const [index, taskId] of taskIds.entries()) {
    const item = page.locator(`[data-sidebar-task-id="${taskId}"]`)
    await item.and(page.locator(`[data-state="${index === 2 ? 'idle' : 'failed'}"]`)).waitFor()
  }
  assert.deepEqual(await snapshot(page), before)
}

/** 历史请求即使拿旧版本再次调用，也不能改变任何Run或验收。 */
export const assertOldDecisionsRejected = async (page: Page) => {
  const before = await snapshot(page)
  for (const request of before.humanRequests) {
    const code = await page.evaluate(async (human) => {
      try {
        await window.weftpilot!.workflow.resolveHuman({
          key: crypto.randomUUID(),
          input: {
            requestId: human.id,
            expectedVersion: 1,
            expectedDigest: human.digest,
            response: { decision: 'approved' },
          },
        })
        return 'UNEXPECTED_APPROVAL'
      } catch (error) {
        return error instanceof Error ? error.message : ''
      }
    }, request)
    assert.ok(
      code.includes(
        request.status === 'expired' ? 'HUMAN_REQUEST_EXPIRED' : 'HUMAN_REQUEST_NOT_PENDING',
      ),
    )
    assert.deepEqual(await snapshot(page), before)
  }
}
