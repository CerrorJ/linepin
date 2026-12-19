import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, configure, snapshot, quit } from './workflow-helpers'

test('真实窗口按对话 ID 删除，取消无写入，重启后同名对话保留', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  let application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    const state = await snapshot(page)
    const taskIds = await page.evaluate(
      async (input) => {
        const api = window.weftpilot!.workflow
        const first = await api.createTask({ key: crypto.randomUUID(), input })
        const other = await api.createTask({ key: crypto.randomUUID(), input })
        return [first, other].map((result) => (result as { id: string }).id)
      },
      {
        projectId: state.projects[0]!.id,
        roleId: state.roles[0]!.id,
        title: '同名对话',
        goal: '测试对话操作',
        acceptanceCriteria: '无需执行',
      },
    )
    const [first, other] = taskIds.map((id) => `[data-sidebar-task-id="${id}"]`)
    await page.locator(first!).click()
    const row = page.locator('.sidebar-task-row').filter({ has: page.locator(first!) })
    const menu = row.getByRole('button', { name: /对话操作/ })
    const dialog = page.getByRole('dialog', { name: '从列表移除', exact: true })
    const confirm = async () => {
      await menu.click()
      await row.getByRole('menuitem', { name: '从列表移除', exact: true }).click()
      await dialog.waitFor()
    }
    await confirm()
    await dialog.getByRole('button', { name: '取消', exact: true }).click()
    await dialog.waitFor({ state: 'detached' })
    assert.ok((await snapshot(page)).tasks.every((item) => !item.archivedAt))
    await confirm()
    await dialog.getByRole('button', { name: '确认移除', exact: true }).click()
    await page.locator(first!).waitFor({ state: 'detached' })
    await page.locator(other!).waitFor()
    const after = await snapshot(page)
    assert.ok(after.tasks.find((item) => item.id === taskIds[0])?.archivedAt)
    assert.deepEqual(after.runs, state.runs)
    await quit(application)
    application = await launch(fixture.data)
    const reopened = await application.firstWindow()
    await reopened.locator(other!).waitFor()
    assert.equal(await reopened.locator(first!).count(), 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
