import { openProjectChats } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareTeamHandoffFixture } from './delivery-fixture'
import { launch, quit, snapshot } from './workflow-helpers'

test('团队详情分页查看真实交接事件，跨 CLI 应用证据可追到子任务', { timeout: 65000 }, async () => {
  const fixture = await prepareTeamHandoffFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    const original = await snapshot(page)
    await openProjectChats(page)
    await page.locator(`[data-task-id="${fixture.taskId}"]`).click()
    await page.getByRole('button', { name: '查看时间线', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '团队交接时间线', exact: true })
    const events = dialog.getByRole('list', { name: '团队交接记录', exact: true })
    await events.getByText('controlled_timeline_check', { exact: true }).first().waitFor()
    assert.equal(await events.locator(':scope > li').count(), 24)
    await dialog.getByRole('button', { name: '加载更早的记录', exact: true }).click()
    const firstOlder = events.locator(':scope > li').nth(24)
    await firstOlder.waitFor()
    assert.equal(await firstOlder.evaluate((node) => node === document.activeElement), true)
    const applicationEvent = events.locator(':scope > li').filter({ hasText: '已应用上游交付' })
    await applicationEvent.getByText('形成交付 · v1', { exact: true }).waitFor()
    await applicationEvent.getByText('Claude Code', { exact: true }).waitFor()
    await events.getByText('Codex', { exact: true }).first().waitFor()
    await events.getByText('通过验收', { exact: true }).waitFor()
    await dialog.getByRole('button', { name: '查看最新记录', exact: true }).click()
    await applicationEvent.waitFor({ state: 'detached' })
    assert.equal(await events.locator(':scope > li').count(), 24)
    await events.getByRole('button', { name: '核对交付', exact: true }).first().click()
    await page.getByRole('heading', { name: '核对交付', exact: true }).waitFor()
    assert.deepEqual(await snapshot(page), original)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
