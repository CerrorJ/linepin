import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareDeliveryFixture } from './delivery-fixture'
import { launch, quit, snapshot, waitForSnapshot } from './workflow-helpers'

test(
  '只用键盘：开始对话、搜索切换、定位并确认验收，菜单与命令面板归还焦点',
  {
    timeout: 60000,
  },
  async () => {
    const fixture = await prepareDeliveryFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await page.locator(`[data-sidebar-task-id="${fixture.taskId}"]`).waitFor()
      const before = await snapshot(page)
      const target = before.tasks.find((task) => task.id === fixture.taskId)!

      await page.keyboard.press('ControlOrMeta+n')
      await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA')
      await page.keyboard.type('键盘新建的对话')
      await page.keyboard.press('Enter')
      await page.getByRole('heading', { name: '键盘新建的对话', exact: true }).waitFor()
      assert.equal((await snapshot(page)).tasks.length, before.tasks.length + 1)

      await page.keyboard.press('ControlOrMeta+k')
      const palette = page.getByRole('dialog', { name: '搜索与命令', exact: true })
      await palette.waitFor()
      await page.keyboard.type(target.title)
      await page.keyboard.press('Enter')
      await palette.waitFor({ state: 'hidden' })
      await page.getByRole('heading', { name: target.title, exact: true }).waitFor()

      // 快捷键只定位到决定按钮，不会直接验收；再按一次回车才提交。
      await page.keyboard.press('ControlOrMeta+j')
      await page.waitForFunction(() => document.activeElement?.textContent === '验收通过')
      assert.equal(
        (await snapshot(page)).tasks.find((t) => t.id === target.id)?.status,
        'in_review',
      )
      await page.keyboard.press('Enter')
      await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) => state.tasks.find((t) => t.id === target.id)?.status === 'done',
      })

      // 内核先完成验收，侧栏随后才按最近活动重排；目标仍在末位时没有下一个对话。
      await page
        .locator('[data-sidebar-task-id]')
        .first()
        .and(page.locator(`[data-sidebar-task-id="${target.id}"]`))
        .waitFor()
      await page.keyboard.press('ControlOrMeta+ArrowDown')
      await page
        .getByRole('heading', { name: target.title, exact: true })
        .waitFor({ state: 'hidden' })
      await page.keyboard.press('ControlOrMeta+d')
      await page.getByRole('region', { name: '任务现场', exact: true }).waitFor()
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
