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
import {
  openHumanPage,
  openTaskSite,
  openSettingsPage,
  setDisplayPreferences,
  openConversation,
} from './navigation-helpers'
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
      await form
        .getByRole('combobox', { name: '角色或团队', exact: true })
        .selectOption({ label: '测试开发者' })
      const title = '增加 CSV 导出'
      const goal = `${title}\n保留当前数据权限`
      await form.getByLabel('任务目标').fill(goal)
      await form.getByRole('button', { name: '发送', exact: true }).click()

      const detail = page.getByRole('complementary', { name: '任务详情' })
      await detail.getByRole('heading', { name: title, exact: true }).waitFor()
      // 任务现场默认收起，把宽度留给对话；需要时再展开。
      const railButton = detail.getByRole('button', { name: '任务现场', exact: true })
      assert.equal(await railButton.getAttribute('aria-expanded'), 'false')
      const site = await openTaskSite(page)
      await detail.getByRole('heading', { name: '执行成员' }).waitFor()
      await detail.locator('.execution-members').getByText('测试开发者', { exact: true }).waitFor()
      assert.equal(await detail.evaluate((node) => getComputedStyle(node).position), 'relative')
      assert.equal(await page.getByRole('heading', { name: '任务', exact: true }).count(), 0)
      assert.equal(await page.getByRole('searchbox', { name: '搜索任务' }).count(), 0)
      await page.locator('.sidebar-project button[aria-current="page"]').getByText(title).waitFor()
      await page.locator('.topbar .breadcrumbs').getByText('报表服务', { exact: true }).waitFor()
      const composer = detail.getByRole('form', { name: '下次执行输入' })
      await composer.getByRole('textbox').fill('未保存的补充要求')
      // 对话即任务现场：没有页签，交付与历次执行收在右侧面板。
      assert.equal(await detail.getByRole('tab').count(), 0)
      await site.getByText('执行完成后会在这里显示交付。').waitFor()
      await site.getByRole('region', { name: '历次执行' }).getByText('尚无执行记录').waitFor()
      assert.equal(await composer.getByRole('textbox').inputValue(), '未保存的补充要求')
      await composer.getByRole('textbox').fill('')
      await detail
        .getByRole('region', { name: '暂时无法开始', exact: true })
        .getByRole('button', { name: '取消', exact: true })
        .click()
      await detail.locator('.composer-actions').getByRole('button', { name: '开始执行' }).waitFor()
      const capture = await assertNeutralAppearance(page)
      assert.ok(capture.darkContrast >= 4.5)
      assert.ok(capture.lightContrast >= 4.5)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/linepin-aligned-light.png' })
      await setDisplayPreferences(page, { theme: 'dark' })
      await page.screenshot({ path: '.tmp/evidence/linepin-aligned-dark.png' })
      await railButton.click()
      await site.waitFor({ state: 'hidden' })
      await page.setViewportSize({ width: 700, height: 760 })
      await openTaskSite(page)
      assert.equal(await composer.isVisible(), false)
      await page.keyboard.press('Escape')
      await composer.waitFor()
      assert.equal(await railButton.getAttribute('aria-expanded'), 'false')
      assert.equal(await railButton.evaluate((button) => document.activeElement === button), true)
      assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
      await page.setViewportSize({ width: 1120, height: 820 })

      assert.equal(await page.locator('.cli-status-bar').count(), 0)
      await openSettingsPage(page, 'runtime')
      const environment = page.getByRole('region', { name: '执行环境', exact: true })
      const engines = environment.locator('.execution-engine .cli-identity')
      assert.equal(await engines.locator('svg').count(), 3)
      assert.deepEqual(
        (await engines.evaluateAll((items) => items.map((i) => i.getAttribute('data-cli')))).sort(),
        ['agy', 'claude', 'codex'],
      )
      // Claude CLI 不主动提供额度，执行环境里不再展示空的额度区块。
      const claudeDetail = environment.locator('.cli-runtime-detail', {
        has: page.locator('h3 .cli-identity[data-cli="claude"]'),
      })
      await claudeDetail.waitFor()
      assert.equal(await claudeDetail.getByRole('region', { name: '默认 CLI 账户额度' }).count(), 0)
      await page
        .getByRole('button', { name: /^(返回工作区|Back to workspace)$/, exact: true })
        .click()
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

      await openHumanPage(page)
      await detail.waitFor({ state: 'detached' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '升级前的固定分工仍可查看：父任务页显示两种 CLI 和固定上游交付',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareTeamHandoffFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await openHumanPage(page)
      const inbox = page.locator('.attention-page')
      const pending = inbox.locator('[data-attention-task]')
      await pending.getByText('核对交付', { exact: true }).waitFor()
      assert.equal(await pending.count(), 1)
      assert.equal(await page.locator('.sidebar-attention .navigation-count').innerText(), '1')
      await pending.getByText('受控展示项目', { exact: true }).waitFor()
      await page.locator('.sidebar-projects-link').click()
      assert.equal(
        await page
          .locator('.project-card-acceptance')
          .innerText()
          .then((text) => text.includes('0 / 1')),
        true,
      )
      // 侧栏只有一个搜索入口；子任务不占侧栏，从命令面板搜到并打开。
      assert.equal(await page.locator('.sidebar-project-task').count(), 1)
      assert.equal(await page.getByRole('searchbox').count(), 0)
      await page.keyboard.press('ControlOrMeta+k')
      const palette = page.getByRole('dialog', { name: '搜索与命令', exact: true })
      await palette.getByRole('combobox').fill('核对交付')
      await palette.getByRole('option', { name: /核对交付/ }).click()
      await page.getByRole('heading', { name: '核对交付', exact: true }).waitFor()
      const composer = await openProjectComposer(page)
      await composer.getByLabel('任务目标', { exact: true }).fill('修复导出并复核')
      await composer
        .getByRole('combobox', { name: '角色或团队', exact: true })
        .selectOption('team:' + (await snapshot(page)).teams[0]!.id)
      // 新的团队对话不再预排分工，直接发送。
      assert.equal(await composer.getByRole('button', { name: '预览分工' }).count(), 0)
      assert.equal(
        await composer.getByLabel('任务目标', { exact: true }).inputValue(),
        '修复导出并复核',
      )
      await openConversation(page, fixture.taskId)
      const rail = await openTaskSite(page)
      await rail.getByRole('heading', { name: '团队执行动态' }).waitFor()
      await rail.getByRole('heading', { name: '已接收的交付' }).waitFor()
      await rail.getByText('固定历史角色 → 下游验收角色', { exact: true }).waitFor()
      for (const cli of ['Codex', 'Claude Code'])
        await rail.locator('.execution-member').filter({ hasText: cli }).waitFor()
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

const assertNeutralAppearance = async (page: Page) => {
  const measure = async () => {
    const [backgroundColor, color] = await page.evaluate(() => {
      const button = document.querySelector('.composer-send')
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
