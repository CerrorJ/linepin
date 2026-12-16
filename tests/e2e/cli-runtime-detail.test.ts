import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareHumanStateFixture } from './human-state-fixture'
import { launch, quit, snapshot } from './workflow-helpers'
import { openSettingsPage } from './navigation-helpers'

test(
  '设置·执行环境按 CLI 查看在途执行，版本检查只读并返回正确任务',
  { timeout: 55000 },
  async () => {
    const fixture = await prepareHumanStateFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      const before = await snapshot(page)
      assert.equal(await page.locator('.cli-status-bar').count(), 0)
      await openSettingsPage(page, 'runtime')
      const environment = page.getByRole('region', { name: '执行环境', exact: true })
      const claude = environment.locator('.execution-engine[data-cli="claude"]')
      const codex = environment.locator('.execution-engine[data-cli="codex"]')
      await claude.getByText('当前没有在途执行', { exact: true }).waitFor()
      assert.equal(await claude.getByText('尚未检查', { exact: true }).count(), 2)
      const first = before.tasks.find((task) => task.id === fixture.tasks[0])!
      const row = codex.getByRole('region', { name: '在途执行' }).locator('li').filter({
        hasText: first.title,
      })
      await row.getByText('待你确认', { exact: true }).waitFor()
      const checks = codex.getByRole('region', { name: 'CLI分项检查', exact: true })
      assert.equal(await checks.getByText('尚未检查', { exact: true }).count(), 2)
      await checks.getByRole('button', { name: '读取版本', exact: true }).click()
      await checks.locator('time[datetime]').waitFor()
      assert.equal(await checks.getByText('尚未检查', { exact: true }).count(), 1)
      await row.getByRole('button', { name: '打开任务', exact: true }).click()
      await environment.waitFor({ state: 'detached' })
      const detail = page.getByRole('complementary', { name: '任务详情' })
      await detail.getByRole('heading', { name: first.title, exact: true }).waitFor()
      assert.deepEqual((await snapshot(page)).runs, before.runs)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
