import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'
import type { Page } from 'playwright'
import { openProjectChats, setDisplayPreferences } from './navigation-helpers'
import { prepareTeamHandoffFixture } from './delivery-fixture'

test(
  '侧栏快速创建任务后打开页内详情，CLI 状态和待我处理使用真实内核',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository, { projectName: '报表服务' })
      const form = await openProjectComposer(page)
      await form.getByRole('heading', { name: '报表服务', exact: true }).waitFor()
      assert.equal(await form.getByLabel('所属项目', { exact: true }).count(), 0)
      const title = '增加 CSV 导出'
      const goal = `${title}\n保留当前数据权限`
      await form.getByLabel('任务目标').fill(goal)
      await form.getByRole('button', { name: '发送', exact: true }).click()

      const detail = page.getByRole('complementary', { name: '任务详情' })
      await detail.getByRole('heading', { name: title, exact: true }).waitFor()
      await detail.getByRole('heading', { name: '执行成员' }).waitFor()
      await detail.locator('.execution-members').getByText('测试开发者', { exact: true }).waitFor()
      assert.equal(await detail.evaluate((node) => getComputedStyle(node).position), 'relative')
      assert.equal(await page.getByRole('heading', { name: '任务', exact: true }).count(), 0)
      assert.equal(await page.getByRole('searchbox', { name: '搜索任务' }).count(), 0)
      await page.locator('.sidebar-project button[aria-current="page"]').getByText(title).waitFor()
      await page.locator('.topbar .breadcrumbs').getByText('报表服务', { exact: true }).waitFor()
      const chat = detail.getByRole('tab', { name: '对话', exact: true })
      const composer = detail.getByRole('form', { name: '下次执行输入' })
      await composer.getByRole('textbox').fill('未保存的补充要求')
      await chat.focus()
      await page.keyboard.press('ArrowRight')
      await detail
        .getByRole('tabpanel', { name: '交付与验收' })
        .getByText('执行完成后会在这里显示交付。')
        .waitFor()
      assert.equal(await composer.isVisible(), false)
      await page.keyboard.press('End')
      await detail.getByRole('tabpanel', { name: '执行记录' }).getByText('尚无执行记录').waitFor()
      await page.keyboard.press('Home')
      assert.equal(await composer.getByRole('textbox').inputValue(), '未保存的补充要求')
      await composer.getByRole('textbox').fill('')
      await detail
        .getByRole('region', { name: '暂时无法开始', exact: true })
        .getByRole('button', { name: '取消', exact: true })
        .click()
      await detail.locator('.run-controls').getByRole('button', { name: '开始执行' }).waitFor()
      const capture = await assertNeutralAppearance(page)
      assert.ok(capture.darkContrast >= 4.5)
      assert.ok(capture.lightContrast >= 4.5)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/linepin-aligned-light.png' })
      await setDisplayPreferences(page, { theme: 'dark' })
      await page.screenshot({ path: '.tmp/evidence/linepin-aligned-dark.png' })
      await page.setViewportSize({ width: 700, height: 760 })
      const railButton = detail.getByRole('button', { name: '任务现场', exact: true })
      await railButton.click()
      await detail.getByRole('region', { name: '任务现场', exact: true }).waitFor()
      assert.equal(await composer.isVisible(), false)
      await page.keyboard.press('Escape')
      await composer.waitFor()
      assert.equal(await railButton.getAttribute('aria-expanded'), 'false')
      assert.equal(await railButton.evaluate((button) => document.activeElement === button), true)
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
      await page.setViewportSize({ width: 1120, height: 820 })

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
      assert.equal(state.tasks[0]?.acceptanceCriteria, goal)
      assert.equal(state.runs.length, 0)

      await openProjectChats(page)
      await page.getByRole('button', { name: '待处理', exact: true }).click()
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
    await openProjectChats(page)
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

const assertNeutralAppearance = async (page: Page) => {
  const measure = async () => {
    const [backgroundColor, color] = await page.evaluate(() => {
      const button = document.querySelector('.task-run-actions .primary')
      if (!button) throw new Error('TASK_PRIMARY_ACTION_MISSING')
      const css = getComputedStyle(button)
      return [css.backgroundColor, css.color] as const
    })
    const background = rgb(backgroundColor)
    const luminances = [luminance(background), luminance(rgb(color))].sort((a, b) => b - a)
    return { background, contrast: (luminances[0]! + 0.05) / (luminances[1]! + 0.05) }
  }
  await setDisplayPreferences(page, { theme: 'dark' })
  const dark = await measure()
  assert.ok(
    dark.background[2]! >= dark.background[1]! && dark.background[1]! >= dark.background[0]!,
  )
  await setDisplayPreferences(page, { theme: 'light' })
  const light = await measure()
  assert.ok(
    light.background[2]! >= light.background[1]! && light.background[1]! >= light.background[0]!,
  )
  return { darkContrast: dark.contrast, lightContrast: light.contrast }
}

const rgb = (value: string) =>
  [...value.matchAll(/\d+/g)].slice(0, 3).map(([channel]) => Number(channel))

const luminance = (channels: number[]) =>
  channels
    .map((channel) => channel / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index]!, 0)
