import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import { createFixture, launch, quit, snapshot } from './workflow-helpers'
import { navigate, setDisplayPreferences } from './navigation-helpers'
import { prepareDeliveryFixture } from './delivery-fixture'

test('启动即任务，侧栏与设置入口唯一，空状态只有下一步提示', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await page.getByRole('heading', { name: '任务', exact: true }).waitFor()
    const nav = page.getByRole('navigation', { name: '主导航' })
    for (const name of ['任务', '设置', '发起任务'])
      assert.equal(await nav.getByRole('button', { name, exact: true }).count(), 1)

    for (const name of ['任务管理', '工作台', '全部任务', '待我处理'])
      assert.equal(await nav.getByRole('button', { name, exact: true }).count(), 0)

    assert.equal(await nav.locator('.navigation-count').count(), 0)
    assert.equal(await page.locator('.workspace-metrics, .local-owner, .local-mode').count(), 0)
    await page.getByRole('button', { name: '待处理', exact: true }).click()
    await page.getByText('没有待处理的任务', { exact: true }).waitFor()
    assert.equal(await page.getByRole('heading', { name: '人工请求' }).count(), 0)
    await setDisplayPreferences(page, { theme: 'dark' })
    assert.equal(
      await page.locator('.brand img').evaluate((logo) => getComputedStyle(logo).filter),
      'brightness(1.36)',
    )

    await mkdir('.tmp/evidence', { recursive: true })
    await page.screenshot({ path: '.tmp/evidence/linepin-task-navigation-dark.png' })
    await navigate(page, '需求管理')
    await page.getByRole('heading', { name: '还没有需求' }).waitFor()
    await page.getByText('在项目管理添加项目后，即可新建需求。').waitFor()
    await page.screenshot({ path: '.tmp/evidence/linepin-requirements-dark.png' })
    await navigate(page, '设置')
    await page.getByRole('button', { name: '通知与后台' }).click()
    await page.getByText('关闭窗口后继续运行；从托盘或系统菜单完全退出。').waitFor()
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('待验收和数量从单一任务入口进入，窄屏保留项目与工作状态', { timeout: 60000 }, async () => {
  const fixture = await prepareDeliveryFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    const before = await snapshot(page)
    await page.locator('.sidebar-tasks').getByText('1', { exact: true }).waitFor()
    await setDisplayPreferences(page, { language: 'en', theme: 'light' })
    await page.getByRole('button', { name: 'Needs your input', exact: true }).click()
    await page.locator(`.task-table [data-task-id="${fixture.taskId}"]`).click()
    await page.getByRole('heading', { name: '受控历史任务', exact: true }).waitFor()
    await page.setViewportSize({ width: 700, height: 820 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    )
    assert.equal(await page.getByRole('button', { name: 'Tasks', exact: true }).count(), 1)
    assert.deepEqual(await snapshot(page), before)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
