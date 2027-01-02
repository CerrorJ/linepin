import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { setDisplayPreferences } from './navigation-helpers'
import { prepareScheduleFixture } from './schedule-fixture'
import {
  configure,
  createFixture,
  launch,
  quit,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'

const capture = async (page: Page, name: string) => {
  await mkdir('.tmp/evidence', { recursive: true })
  await page.screenshot({ path: `.tmp/evidence/${name}.png` })
}

const openSchedules = async (page: Page) => {
  await page.locator('.sidebar-actions [data-page="schedules"]').click()
  await page.locator('.schedule-page').waitFor()
}

const chooseAction = async (page: Page, id: string, action: string) => {
  await page.locator(`[data-schedule-id="${id}"] .menu-trigger`).click()
  await page.getByRole('menuitem', { name: action, exact: true }).click()
}

test('定时任务：从侧栏新建、修改、暂停、恢复和删除', { timeout: 90000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository, { projectName: '报表服务' })
    // 入口在“需要你处理”正下方。
    const entries = await page.locator('.sidebar-actions > button').allInnerTexts()
    const attention = entries.findIndex((text) => text.includes('需要你处理'))
    assert.match(entries[attention + 1] ?? '', /定时任务/)
    await openSchedules(page)
    await page.getByRole('heading', { name: '还没有定时任务' }).waitFor()
    await page.getByRole('button', { name: '新建定时任务', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '新建定时任务', exact: true })
    await dialog.getByRole('button', { name: '保存', exact: true }).click()
    assert.equal((await snapshot(page)).schedules.length, 0, '没有内容时不能保存')
    await dialog.getByLabel('要做什么').fill('检查昨天的提交\n只列出问题，不修改文件')
    await dialog
      .getByRole('combobox', { name: '角色或团队', exact: true })
      .selectOption({ label: '测试开发者' })
    await dialog.getByLabel('重复方式').selectOption({ label: '每周' })
    await dialog.getByRole('button', { name: '周五', exact: true }).click()
    await dialog.getByLabel('时间', { exact: true }).fill('18:30')
    await capture(page, 'schedule-time-zh-light')
    await capture(page, 'schedule-form-zh-light')
    await dialog.getByRole('button', { name: '保存', exact: true }).click()
    await dialog.waitFor({ state: 'detached' })

    let schedule = (await snapshot(page)).schedules[0]!
    const role = (await snapshot(page)).roles.find((item) => item.name === '测试开发者')!
    assert.equal(schedule.title, '检查昨天的提交')
    assert.deepEqual(schedule.target, { type: 'role', roleId: role.id })
    assert.equal(schedule.rule.kind === 'cron' && schedule.rule.expression, '30 18 * * 1,5')
    const item = page.locator(`[data-schedule-id="${schedule.id}"]`)
    await item.getByText('周一、周五 18:30').waitFor()
    await item.getByText('已开启', { exact: true }).waitFor()

    const next = schedule.nextRunAt
    await chooseAction(page, schedule.id, '编辑')
    const editor = page.getByRole('dialog', { name: '编辑定时任务', exact: true })
    assert.equal(await editor.getByLabel('时间', { exact: true }).inputValue(), '18:30')
    await editor.getByLabel('要做什么').fill('检查本周的提交')
    await editor.getByRole('button', { name: '保存', exact: true }).click()
    await editor.waitFor({ state: 'detached' })
    schedule = (await snapshot(page)).schedules[0]!
    assert.equal(schedule.title, '检查本周的提交')
    assert.equal(schedule.nextRunAt, next, '只改内容不影响下一次时间')

    await chooseAction(page, schedule.id, '暂停')
    await item.getByText('已暂停', { exact: true }).waitFor()
    assert.equal((await snapshot(page)).schedules[0]!.nextRunAt, null)
    await chooseAction(page, schedule.id, '恢复')
    await item.getByText('已开启', { exact: true }).waitFor()

    await chooseAction(page, schedule.id, '删除')
    await page.getByRole('button', { name: '确认删除', exact: true }).click()
    await page.getByRole('heading', { name: '还没有定时任务' }).waitFor()
    assert.equal((await snapshot(page)).runs.length, 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test(
  '定时任务：间隔、一次与自定义 Cron；无效或过去的时间说明原因',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await openSchedules(page)
      await page.getByRole('button', { name: '新建定时任务', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '新建定时任务', exact: true })
      await dialog.getByLabel('要做什么').fill('巡检')
      await dialog.getByLabel('重复方式').selectOption({ label: 'Cron 表达式' })
      const expression = dialog.getByRole('textbox', { name: /Cron 表达式/ })
      await expression.fill('0 0 30 2 *')
      await dialog.getByRole('button', { name: '保存', exact: true }).click()
      await dialog
        .getByRole('alert')
        .getByText(/执行时间的写法无效/)
        .waitFor()
      assert.equal(await expression.inputValue(), '0 0 30 2 *', '被拒绝后保留输入')
      await dialog.getByLabel('重复方式').selectOption({ label: '固定间隔' })
      const every = dialog.getByLabel('间隔', { exact: true })
      await dialog.getByLabel('单位').selectOption({ label: '分钟' })
      await every.fill('89')
      await every.press('ArrowUp')
      assert.equal(await every.inputValue(), '90', '隐藏增减箭头后方向键仍可调整')
      await capture(page, 'schedule-interval-zh-light')
      await dialog.getByRole('button', { name: '保存', exact: true }).click()
      await dialog.waitFor({ state: 'detached' })
      await page.getByText('每 90 分钟', { exact: true }).waitFor()
      const saved = (await snapshot(page)).schedules[0]!
      assert.deepEqual(saved.rule, { kind: 'interval', everyMs: 5400000 })
      // 不指定角色时直接使用 CLI，界面不显示内置角色的名字。
      await chooseAction(page, saved.id, '编辑')
      const editor = page.getByRole('dialog', { name: '编辑定时任务', exact: true })
      assert.equal(
        await editor.getByRole('combobox', { name: '角色或团队', exact: true }).inputValue(),
        '',
      )
      await editor.getByLabel('重复方式').selectOption({ label: '只执行一次' })
      await editor.locator('input[type="datetime-local"]').focus()
      await capture(page, 'schedule-once-zh-light')
      await editor.getByRole('button', { name: '保存', exact: true }).click()
      await editor.waitFor({ state: 'detached' })
      const state = await waitForSnapshot({
        page,
        timeout: 5000,
        predicate: ({ schedules }) => schedules[0]?.rule.kind === 'once',
      })
      assert.ok(Date.parse(state.schedules[0]!.nextRunAt!) > Date.now())
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('定时任务：结果、失败和错过都有说明，每一轮接在同一段对话里', { timeout: 90000 }, async () => {
  const fixture = await prepareScheduleFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await waitForSnapshot({
      page,
      timeout: 10000,
      predicate: ({ scheduleRuns }) => scheduleRuns.some((run) => run.code === 'SCHEDULE_MISSED'),
    })
    await openSchedules(page)
    const item = (id: string) => page.locator(`[data-schedule-id="${id}"]`)
    await item(fixture.missedId).getByText('到点时应用没有运行。').waitFor()
    await item(fixture.missedId).getByText('已结束', { exact: true }).waitFor()
    await item(fixture.weeklyId).getByText('未完成', { exact: true }).waitFor()
    await item(fixture.dailyId).getByText('已完成', { exact: true }).first().waitFor()
    await capture(page, 'schedules-zh-light')
    await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
    await page.locator('.sidebar-actions [data-page="schedules"]').click()
    await item(fixture.missedId).getByText('The app was not running at that time.').waitFor()
    await application.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.setContentSize(700, 760),
    )
    const overflow = await page.evaluate(
      'document.documentElement.scrollWidth - document.documentElement.clientWidth',
    )
    assert.ok(Number(overflow) <= 0, `窄窗口横向溢出 ${overflow}px`)
    await capture(page, 'schedules-en-dark-700')
    await item(fixture.dailyId).getByRole('button', { name: 'Open conversation' }).click()
    await page.locator('.task-turn-schedule').nth(1).waitFor()
    assert.equal(await page.locator('.task-turn-schedule').count(), 2)
    await capture(page, 'schedule-conversation-en-dark')
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
