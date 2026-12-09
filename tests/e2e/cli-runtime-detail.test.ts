import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareHumanStateFixture } from './human-state-fixture'
import { launch, quit, snapshot } from './workflow-helpers'

test('真实底栏按 CLI 查看在途执行，版本检查只读并返回正确任务', { timeout: 55000 }, async () => {
  const fixture = await prepareHumanStateFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    const before = await snapshot(page)
    const codex = page.getByRole('button', { name: 'Codex · 查看 CLI 状态', exact: true })
    const claude = page.getByRole('button', { name: 'Claude Code · 查看 CLI 状态', exact: true })
    const details = page.getByRole('dialog', { name: 'CLI 状态详情' })
    await claude.click()
    await details.getByText('当前没有在途执行', { exact: true }).waitFor()
    assert.equal(await details.getByText('尚未检查', { exact: true }).count(), 2)
    await page.keyboard.press('Escape')
    await details.waitFor({ state: 'detached' })
    assert.equal(await claude.evaluate((node) => node === document.activeElement), true)
    assert.equal(await codex.getByText('0 项执行中', { exact: true }).count(), 1)
    assert.equal(
      await codex.evaluate((node) =>
        document.getElementById(node.getAttribute('aria-describedby') ?? '')?.textContent?.trim(),
      ),
      '0 项执行中',
    )
    await codex.click()
    const tasks = details.getByRole('region', { name: '在途执行' })
    const first = before.tasks.find((task) => task.id === fixture.tasks[0])!
    const row = tasks.locator('li').filter({ hasText: first.title })
    await row.getByText('等待确认', { exact: true }).waitFor()
    const checks = details.getByRole('region', { name: 'CLI分项检查', exact: true })
    assert.equal(await checks.getByText('尚未检查', { exact: true }).count(), 2)
    await checks.getByRole('button', { name: '读取版本', exact: true }).click()
    await checks.locator('time[datetime]').waitFor()
    assert.equal(await checks.getByText('尚未检查', { exact: true }).count(), 1)
    await page.keyboard.press('Escape')
    await details.waitFor({ state: 'detached' })
    await codex.click()
    await checks.locator('time[datetime]').waitFor()
    await row.getByRole('button', { name: '打开任务', exact: true }).click()
    await details.waitFor({ state: 'detached' })
    const detail = page.getByRole('complementary', { name: '任务详情' })
    await detail.getByRole('heading', { name: first.title, exact: true }).waitFor()
    assert.deepEqual((await snapshot(page)).runs, before.runs)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
