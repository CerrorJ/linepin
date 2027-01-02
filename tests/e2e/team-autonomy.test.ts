import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import { prepareAutonomousTeamFixture } from './delivery-fixture'
import {
  openConversation,
  openHumanPage,
  openTaskSite,
  selectAttention,
  setDisplayPreferences,
} from './navigation-helpers'
import { launch, quit, snapshot } from './workflow-helpers'

for (const [language, theme, words] of [
  [
    'zh-CN',
    'light',
    {
      team: '团队协作',
      reviewed: '已复核',
      handoffs: '交接记录',
      next: '接着说，会沿用之前的上下文和改动',
    },
  ],
  [
    'en',
    'dark',
    {
      team: 'Teams',
      reviewed: 'Reviewed',
      handoffs: 'Handoffs',
      next: 'Keep going. Earlier context and changes carry over.',
    },
  ],
] as const)
  test(
    `自主协作${language}：负责人派活并汇总，不要求用户验收，交接可查，完成后可接着说`,
    { timeout: 60000 },
    async () => {
      const fixture = await prepareAutonomousTeamFixture()
      const application = await launch(fixture.data)
      try {
        const page = await application.firstWindow()
        await setDisplayPreferences(page, { language, theme })
        const before = await snapshot(page)
        assert.equal(before.tasks.find((task) => task.id === fixture.taskId)?.status, 'done')
        await openConversation(page, fixture.taskId)
        await page.getByText('CONTROLLED_LEAD_SUMMARY', { exact: true }).waitFor()
        const card = page.getByRole('region', { name: words.team, exact: true })
        assert.equal(await card.locator('.team-step').count(), 2)
        await card.getByText(words.reviewed, { exact: true }).waitFor()
        // 验收在团队内部完成，不出现验收按钮。
        assert.equal(
          await page.getByRole('button', { name: /^(验收通过|Accept delivery)$/ }).count(),
          0,
        )
        await page.getByRole('textbox', { name: words.next, exact: true }).waitFor()
        await mkdir('.tmp/evidence', { recursive: true })
        await page.screenshot({ path: `.tmp/evidence/team-autonomy-${language}.png` })
        const rail = await openTaskSite(page)
        await rail.getByRole('heading', { name: words.handoffs, exact: true }).waitFor()
        assert.equal(await rail.locator('.team-handoffs > li').count(), 2)
        await rail.locator('.team-handoffs details').nth(1).locator('summary').click()
        await rail.getByText('CONTROLLED_MEMBER_DRAFT', { exact: true }).waitFor()
        await page.screenshot({ path: `.tmp/evidence/team-handoffs-${language}.png` })
        // 成员任务可以查看，但不能单独启动或发消息。
        await rail.locator('.team-handoffs .link-button').first().click()
        await page.getByRole('heading', { name: '起草说明', exact: true }).waitFor()
        assert.equal(await page.locator('.task-run-composer').count(), 0)
        assert.equal(await page.locator('.run-controls').count(), 0)
        // 打开成员子任务时，侧栏在所属对话下展开交接流程并标出当前一步。
        const flow = page.locator('.sidebar-flow')
        const steps = flow.locator('[data-sidebar-task-id]')
        assert.equal(await flow.locator('[data-flow-run-id]').count(), 1)
        assert.equal(await steps.count(), 2)
        assert.equal(await steps.first().getAttribute('aria-current'), 'page')
        assert.equal(await page.locator('.sidebar-project-task').count(), 1)
        await steps.nth(1).click()
        await page.waitForFunction(
          () =>
            document
              .querySelectorAll('.sidebar-flow [data-sidebar-task-id]')[1]
              ?.getAttribute('aria-current') === 'page',
        )
        // 成员名和标题再长也只在行内截断，不能把侧栏撑出横向滚动。
        assert.equal(
          await page
            .locator('.sidebar-workflow')
            .evaluate((node) => node.scrollWidth <= node.clientWidth),
          true,
        )
        await page.screenshot({
          path: `.tmp/evidence/sidebar-flow-team-${language}.png`,
          animations: 'disabled',
        })
        await page.locator('.sidebar-flow-toggle').click()
        assert.equal(await flow.count(), 0)
        assert.equal(
          await page.locator('.sidebar-project-task').getAttribute('aria-current'),
          'page',
        )
        assert.deepEqual(await snapshot(page), before)
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )

test(
  '意外退出后重新打开，成员的提问仍在：待处理页出现该问题，负责人显示成员执行中，消息先保存给负责人',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareAutonomousTeamFixture({ asking: true })
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      const state = await snapshot(page)
      const member = state.tasks.find((task) => task.parentTaskId === fixture.taskId)!
      await openHumanPage(page)
      const detail = await selectAttention(page, member.id)
      await detail.getByText('这份说明写给谁看？').waitFor()
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/team-member-question.png' })
      await openConversation(page, fixture.taskId)
      const composer = page.getByRole('form', { name: '下次执行输入' })
      await composer.getByRole('textbox').fill('说明控制在一页内')
      await composer.getByRole('button', { name: '发送给负责人' }).click()
      await composer.getByRole('status').filter({ hasText: '已发给负责人' }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/team-waiting.png' })
      const after = await snapshot(page)
      const parent = after.tasks.find((task) => task.id === fixture.taskId)!
      assert.equal(parent.supplements?.at(-1)?.text, '说明控制在一页内')
      assert.equal(after.runs.length, state.runs.length)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
