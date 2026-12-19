import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import { createFixture, launch, configure, createTask, snapshot, quit } from './workflow-helpers'
import { navigate } from './navigation-helpers'

test(
  '桌面主导航：侧栏对话与状态圆点、项目菜单、键盘操作与设置双语明暗',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      const pages = [
        ['项目管理', '项目'],
        ['角色管理', '执行者'],
        ['团队管理', '团队'],
        ['技能中心', '技能'],
        ['设置', '设置'],
      ] as const
      for (const [entry, heading] of pages) {
        await navigate(page, entry)
        await page.getByRole('heading', { name: heading, exact: true }).waitFor()
      }
      await createTask(page, '此任务不启动 CLI，仅检查真实任务导航。', '对齐原型的第一项任务')
      await createTask(page, '保留另一条真实记录用于侧栏。', '另一项任务')
      const state = await snapshot(page)
      assert.equal(state.tasks.length, 2)
      assert.equal(state.runs.length, 0)
      // 侧栏就是对话列表：圆点按状态区分，读屏读出状态；项目下没有单独的列表页或看板。
      const first = page.locator('.sidebar-project-task', { hasText: '对齐原型的第一项任务' })
      assert.equal(await first.getAttribute('data-state'), 'idle')
      assert.equal(await first.getAttribute('aria-description'), '未开始')
      assert.equal(await page.getByRole('searchbox', { name: '搜索任务' }).count(), 0)
      await first.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('heading', { name: '对齐原型的第一项任务', exact: true }).waitFor()
      await page
        .locator('.sidebar-project')
        .getByRole('button', { name: '另一项任务', exact: true })
        .click()
      await page.getByRole('heading', { name: '另一项任务', exact: true }).waitFor()
      // “⋯”菜单：Esc 关闭并把焦点还给按钮；项目设置以对话框打开。
      const more = page.locator('.sidebar-project-row .sidebar-project-more')
      await more.click()
      const menu = page.getByRole('menu')
      await menu.getByRole('menuitem', { name: '在文件夹中打开' }).waitFor()
      await page.keyboard.press('Escape')
      await menu.waitFor({ state: 'detached' })
      assert.equal(await more.evaluate((element) => element === document.activeElement), true)
      await more.click()
      await menu.getByRole('menuitem', { name: '项目设置' }).click()
      const settings = page.getByRole('dialog', { name: '项目设置', exact: true })
      await settings.getByLabel('项目名称', { exact: true }).waitFor()
      await settings.getByRole('button', { name: '取消', exact: true }).click()
      await settings.waitFor({ state: 'detached' })
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/prototype-tasks-zh-light.png' })
      await navigate(page, '设置')
      const preferences = page.locator('.settings-content .appearance-settings')
      await preferences.getByRole('combobox', { name: '语言', exact: true }).selectOption('en')
      await preferences
        .getByRole('combobox', { name: 'Appearance', exact: true })
        .selectOption('dark')
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
      assert.equal(await page.locator('html').getAttribute('lang'), 'en')
      await page.locator('.sidebar-project-task').first().click()
      await page.getByRole('complementary', { name: 'Task details', exact: true }).waitFor()
      await page.setViewportSize({ width: 700, height: 860 })
      await page.screenshot({ path: '.tmp/evidence/prototype-tasks-en-dark-700.png' })
      assert.equal(
        await page.locator('body').evaluate((body) => body.scrollWidth <= innerWidth),
        true,
      )
      assert.deepEqual(errors, [])
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
