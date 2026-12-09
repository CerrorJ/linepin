import assert from 'node:assert/strict'
import { test } from 'node:test'
import { configure, createFixture, launch, quit, snapshot } from './workflow-helpers'
import { prepareTeamHandoffFixture } from './delivery-fixture'

test(
  '侧栏快速创建任务后打开页内详情，CLI 状态和待我处理使用真实内核',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await page.locator('.sidebar-workflow').getByRole('button', { name: '发起任务' }).click()
      const form = page.getByRole('dialog', { name: '创建任务' })
      const title = '增加 CSV 导出'
      const goal = `${title}\n保留当前数据权限`
      await form.getByLabel('任务目标').fill(goal)
      await form.getByLabel('验收条件').fill('导出当前筛选结果')
      await form.getByRole('button', { name: '创建待执行任务' }).click()

      const detail = page.getByRole('complementary', { name: '任务详情' })
      await detail.getByRole('heading', { name: title, exact: true }).waitFor()
      await detail.getByRole('heading', { name: '执行成员' }).waitFor()
      await detail.locator('.execution-members').getByText('测试开发者', { exact: true }).waitFor()
      assert.equal(await detail.evaluate((node) => getComputedStyle(node).position), 'relative')
      const status = page.locator('.cli-status-bar')
      await status.getByText('Claude Code', { exact: true }).waitFor()
      await status.getByText('Codex', { exact: true }).waitFor()
      assert.equal(await status.locator('.cli-identity svg').count(), 2)
      assert.equal(await status.getByText('0 项执行中', { exact: true }).count(), 2)
      await status.getByRole('button', { name: 'Claude Code · 查看 CLI 状态' }).click()
      const cli = page.getByRole('dialog', { name: 'CLI 状态详情' })
      const usage = cli.getByRole('region', { name: 'Claude 上次回传的额度' })
      await usage.getByRole('button', { name: '读取上次额度' }).click()
      await usage.getByRole('status').filter({ hasText: 'CLI 未提供额度' }).waitFor()
      await page.keyboard.press('Escape')
      await cli.waitFor({ state: 'hidden' })
      const rejected = await page.evaluate(async () => {
        try {
          await window.weftpilot!.workflow.runPreview('not-a-run-id')
          return ''
        } catch (error) {
          return String(error)
        }
      })
      assert.match(rejected, /INPUT_INVALID/)
      const state = await snapshot(page)
      assert.equal(state.tasks.length, 1)
      assert.equal(state.tasks[0]?.title, title)
      assert.equal(state.tasks[0]?.goal, goal)
      assert.equal(state.runs.length, 0)

      await page.getByRole('button', { name: '待我处理 0' }).click()
      await detail.waitFor({ state: 'detached' })
      assert.equal(
        await page
          .getByRole('button', { name: '待处理', exact: true })
          .getAttribute('aria-pressed'),
        'true',
      )
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('受控交接数据在真实父任务页显示两种 CLI 图标和固定上游交付', { timeout: 60000 }, async () => {
  const fixture = await prepareTeamHandoffFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await page.getByRole('button', { name: '任务管理', exact: true }).click()
    await page.locator(`[data-task-id="${fixture.taskId}"]`).click()
    const rail = page.getByRole('region', { name: '任务现场', exact: true })
    await rail.getByRole('heading', { name: '团队执行动态' }).waitFor()
    await rail.getByRole('heading', { name: '已接收的交付' }).waitFor()
    await rail.getByText('固定历史角色 → 下游验收角色', { exact: true }).waitFor()
    for (const cli of ['codex', 'claude'])
      await rail.locator(`.execution-members .cli-identity[data-cli="${cli}"] svg`).waitFor()
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
