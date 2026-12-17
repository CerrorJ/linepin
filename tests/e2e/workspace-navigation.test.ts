import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import { createFixture, launch, quit, snapshot } from './workflow-helpers'
import { navigate, setDisplayPreferences } from './navigation-helpers'
import { prepareDeliveryFixture } from './delivery-fixture'

test('启动进入项目，侧栏只有项目内对话入口', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await page.getByRole('heading', { name: '项目', exact: true }).waitFor()
    const nav = page.getByRole('navigation', { name: '主导航' })
    for (const name of ['全部项目', '新对话', '需要你处理', '成员', '技能', '设置'])
      assert.equal(await nav.getByRole('button', { name, exact: true }).count(), 1)

    for (const name of [
      '任务',
      '发起任务',
      '任务管理',
      '工作台',
      '全部任务',
      '待我处理',
      '需求管理',
    ])
      assert.equal(await nav.getByRole('button', { name, exact: true }).count(), 0)

    assert.equal(await nav.locator('.navigation-count').count(), 0)
    assert.equal(await page.locator('.workspace-metrics, .local-owner, .local-mode').count(), 0)
    assert.equal(await page.getByRole('heading', { name: '人工请求' }).count(), 0)
    await setDisplayPreferences(page, { theme: 'dark' })
    assert.equal(
      await page.locator('.brand img').evaluate((logo) => getComputedStyle(logo).filter),
      'brightness(1.36)',
    )

    await mkdir('.tmp/evidence', { recursive: true })
    await page.screenshot({ path: '.tmp/evidence/linepin-task-navigation-dark.png' })
    await navigate(page, '项目管理')
    await page.getByRole('heading', { name: '还没有项目' }).waitFor()
    await page.getByRole('button', { name: '新建项目', exact: true }).waitFor()
    await navigate(page, '设置')
    await page.getByRole('button', { name: '通知与后台' }).click()
    await page.getByRole('region', { name: '通知与后台', exact: true }).waitFor()
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test('待验收和数量归入所属项目，窄屏保留工作状态', { timeout: 60000 }, async () => {
  const fixture = await prepareDeliveryFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    const before = await snapshot(page)
    // 项目行不再重复显示数量角标；待处理数量由读屏描述和顶部“需要你处理”给出。
    await page.locator('.sidebar-project-open[aria-description="待处理 1"]').waitFor()
    assert.equal(await page.locator('.sidebar-project-row .navigation-count').count(), 0)
    await setDisplayPreferences(page, { language: 'en', theme: 'light' })
    // 待验收的对话在侧栏显示为“需要你处理”的橙色圆点，读屏读出同一状态。
    const item = page.locator(`[data-sidebar-task-id="${fixture.taskId}"]`)
    assert.equal(await item.getAttribute('data-state'), 'attention')
    assert.equal(await item.getAttribute('aria-description'), 'Needs you')
    await item.click()
    await page.getByRole('heading', { name: '受控历史任务', exact: true }).waitFor()
    await page.setViewportSize({ width: 700, height: 820 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    )
    assert.equal(await page.getByRole('button', { name: 'Tasks', exact: true }).count(), 0)
    assert.deepEqual(await snapshot(page), before)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
