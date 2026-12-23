import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { ElectronApplication, Page } from 'playwright'
import { prepareAgentToolsFixture, writeClaudeSession } from './agent-tools-fixture'
import { openConversation, setDisplayPreferences } from './navigation-helpers'
import { launch, quit, snapshot, waitForSnapshot } from './workflow-helpers'

const capture = async (page: Page, name: string) => {
  await mkdir('.tmp/evidence', { recursive: true })
  await page.screenshot({ path: `.tmp/evidence/${name}.png` })
}

const assertNoOverflow = async (application: ElectronApplication, page: Page) => {
  await application.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.setContentSize(700, 760),
  )
  const overflow = await page.evaluate(
    'document.documentElement.scrollWidth - document.documentElement.clientWidth',
  )
  assert.ok(Number(overflow) <= 0, `窄窗口横向溢出 ${overflow}px`)
}

test(
  '对话里创建的定时任务可以互相跳转；/compact 不会被当成退回提交',
  { timeout: 90000 },
  async () => {
    const fixture = await prepareAgentToolsFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await openConversation(page, fixture.scheduleTaskId)
      const created = page.getByRole('list', { name: '这段对话创建的定时任务' })
      await created.getByText('工作日 09:00').waitFor()
      await page.getByText('已整理上下文，接着说即可。', { exact: true }).waitFor()

      const composer = page.getByRole('form', { name: '下次执行输入' })
      const box = composer.getByRole('textbox')
      assert.equal(await composer.getAttribute('data-mode'), 'revise')
      await box.fill('/compact 保留接口约定')
      await composer.getByRole('button', { name: '整理上下文', exact: true }).waitFor()
      await composer.getByText('Codex 按自己的方式整理，不参考这里的要求。').waitFor()
      await capture(page, 'agent-tools-schedule-zh-light')
      await box.fill('标题要改')
      await composer.getByRole('button', { name: '要求修改并继续', exact: true }).waitFor()
      await page.getByRole('button', { name: '当前对话操作', exact: true }).click()
      const compact = page.getByRole('menuitem', { name: '整理上下文', exact: true })
      assert.equal(await compact.isEnabled(), true)
      await page.keyboard.press('Escape')
      assert.equal((await snapshot(page)).acceptances.length, 0)

      await created.getByRole('button', { name: '查看定时任务' }).click()
      const source = page.locator('.schedule-source').getByRole('button')
      await source.waitFor()
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.getByText('Weekdays 09:00').waitFor()
      await assertNoOverflow(application, page)
      await capture(page, 'agent-tools-schedules-en-dark-700')
      await source.click()
      await page.getByText('Context compacted. Keep going.', { exact: true }).waitFor()
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('产品方案：核对全文后确认，直接完成并留下交付', { timeout: 90000 }, async () => {
  const fixture = await prepareAgentToolsFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await openConversation(page, fixture.specTaskId)
    const card = page.getByRole('article', { name: '产品方案' })
    await card.getByRole('heading', { name: '登录改版' }).waitFor()
    await card.getByText('方案全文').click()
    await card.getByText('支持短信登录。').waitFor()
    await card.getByText('实现任务 1').click()
    await card.getByText('实现短信登录页面。').waitFor()
    await capture(page, 'agent-tools-spec-zh-light')

    await card.getByRole('button', { name: '要求修改…' }).click()
    const send = card.getByRole('button', { name: '提交修改意见' })
    assert.equal(await send.isDisabled(), true, '没有写明要改什么时不能提交')
    await card.getByRole('button', { name: '返回' }).click()

    await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
    const english = page.getByRole('article', { name: 'Product spec' })
    await english.getByText('Full spec').waitFor()
    await assertNoOverflow(application, page)
    await capture(page, 'agent-tools-spec-en-dark-700')
    await english.getByRole('button', { name: 'Approve spec', exact: true }).click()
    const state = await waitForSnapshot({
      page,
      timeout: 10000,
      predicate: ({ tasks }) =>
        tasks.some((task) => task.id === fixture.specTaskId && task.status === 'done'),
    })
    const run = state.runs.find((item) => item.taskId === fixture.specTaskId)!
    assert.equal(run.status, 'succeeded')
    const delivery = state.deliveries.find((item) => item.runId === run.id)!
    assert.equal(
      state.acceptances.find((item) => item.deliveryId === delivery.id)?.decision,
      'accepted',
    )
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('从历史会话继续：选中后随对话提交，换 CLI 时不带错会话', { timeout: 90000 }, async () => {
  const fixture = await prepareAgentToolsFixture()
  const configDirectory = join(fixture.directory, 'claude-config')
  const title = '之前在终端里聊的登录方案'
  const id = await writeClaudeSession({ configDirectory, repository: fixture.repository, title })
  const application = await launch(fixture.data, { CLAUDE_CONFIG_DIR: configDirectory })
  try {
    const page = await application.firstWindow()
    await page.locator('.sidebar-project-open').first().click()
    const cli = page.getByRole('combobox', { name: '执行 CLI', exact: true })
    await cli.selectOption('claude')
    await page.getByRole('button', { name: '从历史会话继续' }).click()
    const dialog = page.getByRole('dialog', { name: '从历史会话继续' })
    await dialog.getByRole('button', { name: new RegExp(title) }).waitFor()
    await capture(page, 'agent-tools-history-zh-light')
    await dialog.getByRole('button', { name: new RegExp(title) }).click()
    const selected = page.locator('.history-session-selected')
    await selected.getByText(title).waitFor()
    await cli.selectOption('codex')
    await selected.waitFor({ state: 'detached' })
    await cli.selectOption('claude')
    await selected.getByText(title).waitFor()
    await page
      .getByRole('combobox', { name: '角色或团队', exact: true })
      .selectOption({ label: '产品经理' })
    await page.locator('textarea[name="goal"]').fill('接着写完')
    await page.getByRole('button', { name: '发送', exact: true }).click()
    const state = await waitForSnapshot({
      page,
      timeout: 10000,
      predicate: ({ tasks }) => tasks.some((task) => task.goal === '接着写完'),
    })
    const task = state.tasks.find((item) => item.goal === '接着写完')!
    assert.deepEqual(task.historySession, { id, title })
    await page.locator('.task-goals').getByText(title).waitFor()
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
