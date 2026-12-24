import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { test } from 'node:test'
import { prepareHumanStateFixture } from './human-state-fixture'
import { launch, quit, snapshot, waitForSnapshot } from './workflow-helpers'
import {
  setDisplayPreferences,
  openHumanPage,
  openConversation,
  selectAttention,
} from './navigation-helpers'
import { assertNegativeViews, assertOldDecisionsRejected } from './human-negative-views'

const waitUntilAfter = async (expiresAt: string) => {
  const deadline = Date.parse(expiresAt) + 100
  while (Date.now() < deadline)
    await new Promise((resolve) => setTimeout(resolve, Math.min(deadline - Date.now(), 1000)))
}

const expireOrRejectClick = async (
  page: Awaited<ReturnType<Awaited<ReturnType<typeof launch>>['firstWindow']>>,
  { id: requestId, taskId }: { id: string; taskId: string },
) => {
  const status = (await snapshot(page)).humanRequests.find((item) => item.id === requestId)?.status
  if (status === 'expired') return
  assert.equal(status, 'pending', '到期操作前请求已被其他操作改变；保留现场并停止测试')
  try {
    await page.locator(`[data-attention-task="${taskId}"]`).click({ timeout: 2000 })
    await page
      .getByRole('article', { name: '单次操作审批', exact: true })
      .getByRole('button', { name: '批准本次操作并继续', exact: true })
      .click({ timeout: 2000 })
  } catch (error) {
    const request = (await snapshot(page)).humanRequests.find((item) => item.id === requestId)
    if (request?.status !== 'expired') throw error
  }
}

test(
  '受控等待态+实际窗口：带原因拒绝、真实时钟到期拒绝、停止撤销及重启历史',
  { timeout: 150000 },
  async () => {
    const fixture = await prepareHumanStateFixture()
    let application = await launch(fixture.data)
    try {
      let page = await application.firstWindow()
      await openHumanPage(page)
      const initial = await snapshot(page)
      assert.deepEqual(initial, fixture.state)
      const expiring = initial.humanRequests.find((item) => item.taskId === fixture.tasks[0])!
      const rejecting = initial.humanRequests.find((item) => item.taskId === fixture.tasks[1])!
      const cancelling = initial.humanRequests.find((item) => item.taskId === fixture.tasks[2])!
      await selectAttention(page, rejecting.taskId)
      const plan = page.getByRole('article', { name: '方案确认', exact: true })
      // 拒绝会结束执行，先展开再写原因。
      await plan.getByRole('button', { name: '拒绝…', exact: true }).click()
      const reject = plan.getByRole('button', { name: '拒绝并结束本次执行', exact: true })
      assert.equal(await reject.isDisabled(), true)
      await plan.getByRole('textbox', { name: '拒绝原因', exact: true }).fill('   ')
      assert.equal(await reject.isDisabled(), true)
      assert.deepEqual(await snapshot(page), initial)
      const reason = '受控验收拒绝原因；保留，不应自动继续。'
      await plan.getByRole('textbox', { name: '拒绝原因', exact: true }).fill(reason)
      await reject.click()
      const rejected = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) =>
          state.humanRequests.find((item) => item.id === rejecting.id)?.status === 'rejected',
      })
      assert.equal(
        rejected.humanRequests.find((item) => item.id === rejecting.id)?.resolutionReason,
        reason,
      )
      assert.equal(
        rejected.runs.find((item) => item.id === rejecting.runId)?.failureCode,
        'HUMAN_REQUEST_REJECTED',
      )
      await openConversation(page, cancelling.taskId)
      await page.getByRole('button', { name: '停止', exact: true }).click()
      const cancelled = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) =>
          state.humanRequests.find((item) => item.id === cancelling.id)?.status === 'cancelled',
      })
      assert.equal(
        cancelled.runs.find((item) => item.id === cancelling.runId)?.processState,
        'confirmed_ended',
      )
      assert.equal(cancelled.runs.find((item) => item.id === cancelling.runId)?.status, 'stopped')
      await openHumanPage(page)
      // 等待协议允许的真实60秒期限，不改数据库时间或应用时钟。
      await waitUntilAfter(expiring.expiresAt)
      await expireOrRejectClick(page, expiring)
      const expired = await waitForSnapshot({
        page,
        timeout: 10000,
        // 到期不放行，由 CLI 在原会话里收尾；这里的占位 CLI 不能执行，因此以执行失败结束。
        predicate: (state) =>
          state.humanRequests.find((item) => item.id === expiring.id)?.status === 'expired' &&
          state.runs.find((item) => item.id === expiring.runId)?.status === 'failed',
      })
      assert.notEqual(
        expired.runs.find((item) => item.id === expiring.runId)?.failureCode,
        'HUMAN_REQUEST_EXPIRED',
      )
      assert.equal(expired.runs.length, initial.runs.length)
      assert.deepEqual(expired.deliveries, initial.deliveries)
      assert.equal(
        expired.deliveries.some((delivery) =>
          initial.humanRequests.some((request) => request.runId === delivery.runId),
        ),
        false,
      )
      assert.equal(expired.acceptances.length, 0)
      for (const before of initial.runs) {
        const after = expired.runs.find((item) => item.id === before.id)!
        assert.deepEqual(after.roleSnapshot, before.roleSnapshot)
        assert.equal(after.attempt, 1)
        assert.equal(after.processState, 'confirmed_ended')
      }
      await assertOldDecisionsRejected(page)
      await assertNegativeViews(page, fixture.tasks)
      await openHumanPage(page)
      await page.getByRole('checkbox', { name: '包含已处理记录', exact: true }).check()
      await selectAttention(page, rejecting.taskId, /已拒绝/)
      const history = page.getByRole('article', { name: '方案确认', exact: true })
      await history.getByText(reason, { exact: true }).waitFor()
      assert.equal(await page.locator('.human-request button').count(), 0)
      await mkdir('.tmp/evidence', { recursive: true })
      await history.scrollIntoViewIfNeeded()
      await page.screenshot({ path: '.tmp/evidence/human-negative-zh-light.png' })
      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      assert.deepEqual(await snapshot(page), expired)
      await openHumanPage(page)
      assert.equal(await page.getByRole('article').count(), 0)
      await page.getByRole('checkbox', { name: '包含已处理记录', exact: true }).check()
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.setViewportSize({ width: 700, height: 820 })
      for (const [label, request] of [
        ['Cancelled', cancelling],
        ['Expired', expiring],
        ['Rejected', rejecting],
      ] as const) {
        await selectAttention(page, request.taskId, new RegExp(label))
        await page.locator('.human-request .badge').getByText(label, { exact: true }).waitFor()
        assert.equal(await page.locator('.human-request button').count(), 0)
      }
      assert.deepEqual(await snapshot(page), expired)
      await page.keyboard.press('Escape')
      await page.getByRole('article', { name: 'Plan review', exact: true }).scrollIntoViewIfNeeded()
      await page.screenshot({ path: '.tmp/evidence/human-negative-en-dark-700.png' })
      await assertNegativeViews(page, fixture.tasks)
      await writeFile(
        '.tmp/evidence/human-negative-result.json',
        JSON.stringify({ initial, expired }, null, 2),
      )
      await quit(application)
    } catch (error) {
      const page = await application.firstWindow().catch(() => undefined)
      await mkdir('.tmp/evidence', { recursive: true })
      await writeFile(
        `.tmp/evidence/human-negative-failure-${Date.now()}.json`,
        JSON.stringify({ state: page ? await snapshot(page).catch(() => undefined) : undefined }),
      )
      throw error
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
