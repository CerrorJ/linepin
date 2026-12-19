import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import type { Page } from 'playwright'
import { openHumanPage } from './navigation-helpers'
import { snapshot } from './workflow-helpers'

type Phase = 'pending' | 'review' | 'accepted'
type PhaseOptions = { page: Page; taskId: string; phase: Phase; cli: string }
const statusLabels = {
  pending: /^(待你回答|Needs your answer)$/,
  review: /^(待验收|Awaiting review)$/,
  accepted: /^(已完成|Completed)$/,
}
const dotStates = { pending: 'attention', review: 'attention', accepted: 'done' } as const

/** 只浏览真实CLI产生的稳定阶段；各入口必须投影同一任务，浏览不能产生决定或新Run。 */
export const assertHumanCrossPagePhase = async (options: PhaseOptions): Promise<void> => {
  const { page, taskId, phase, cli } = options
  const before = await snapshot(page)
  const task = before.tasks.find((item) => item.id === taskId)!
  const attention = phase !== 'accepted'
  await openHumanPage(page)
  const pendingRow = page.locator('.task-table tr, .human-request').filter({
    has: page.locator(`[data-task-id="${taskId}"]`),
  })
  if (attention) {
    await pendingRow.waitFor()
    await pendingRow.locator('.task-status').filter({ hasText: statusLabels[phase] }).waitFor()
    await pendingRow.locator('[data-task-id]').click()
    const drawer = page.getByRole('complementary', { name: /^(任务详情|Task details)$/ })
    await drawer.getByRole('heading', { name: task.title, exact: true }).waitFor()
  } else assert.equal(await pendingRow.count(), 0)
  await capture(page, `${cli}-${phase}-pending`)
  // 侧栏圆点投影同一任务状态：等待回答与待验收为“需要你处理”，验收后为已完成。
  const item = page.locator(`[data-sidebar-task-id="${taskId}"]`)
  await item.and(page.locator(`[data-state="${dotStates[phase]}"]`)).waitFor()
  assert.equal(await item.count(), 1)
  await capture(page, `${cli}-${phase}-sidebar`)
  await assertRequestHistory(options)
  assert.deepEqual(await snapshot(page), before, '跨页浏览不得写入业务状态、验收或重试')
}

const assertRequestHistory = async ({ page, taskId, phase }: PhaseOptions): Promise<void> => {
  const state = await snapshot(page)
  const task = state.tasks.find((item) => item.id === taskId)!
  await openHumanPage(page)
  const title = task.title
  const request = state.humanRequests.find((item) => item.taskId === taskId)!
  const card = page.getByRole('article').filter({ hasText: title })
  if (phase === 'pending') {
    await card
      .getByRole('combobox', { name: /^(选择回答|Choose an answer)$/, exact: true })
      .waitFor()
    return
  }
  assert.equal(await card.count(), 0, '已回答的请求不能继续混入待处理')
  const history = page.getByRole('checkbox', {
    name: /^(包含已处理记录|Include resolved requests)$/,
    exact: true,
  })
  await history.check()
  await card
    .locator('.badge')
    .filter({ hasText: new RegExp(`^(已回答|Answered) · v${request.version}$`) })
    .waitFor()
  assert.equal(await card.getByRole('button').count(), 0, '历史回答不能再次决定')
  await history.uncheck()
}

const capture = async (page: Page, name: string): Promise<void> => {
  await mkdir('.tmp/evidence', { recursive: true })
  await page.screenshot({ path: `.tmp/evidence/human-cross-${name}.png` })
}
