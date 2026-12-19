import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  quit,
  openTaskComposer,
} from './workflow-helpers'

test(
  '真实删除成员：卡片内确认后归档，成员列表与执行者选择不再出现，记录保留',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const before = await snapshot(page)
      const role = before.roles.find((item) => item.name === '测试开发者')!
      const card = page.locator(`[data-role-id="${role.id}"]`)
      await card.getByRole('button', { name: '删除', exact: true }).click()
      const confirm = card.getByRole('group', { name: '确认删除执行者', exact: true })
      // 取消不改动任何状态。
      await confirm.getByRole('button', { name: '取消', exact: true }).click()
      await confirm.waitFor({ state: 'detached' })
      assert.deepEqual((await snapshot(page)).roleReadiness, before.roleReadiness)
      await card.getByRole('button', { name: '删除', exact: true }).click()
      await confirm.getByRole('button', { name: '确认删除', exact: true }).click()
      await card.waitFor({ state: 'detached' })

      const after = await snapshot(page)
      assert.ok(
        after.roles.some((item) => item.id === role.id),
        '历史角色版本保留',
      )
      const readiness = after.roleReadiness.find((item) => item.roleId === role.id)
      assert.ok(readiness?.archivedAt)
      assert.equal(readiness.enabled, false)

      const composer = await openTaskComposer(page)
      const options = await composer.locator('select[name="role"] option').allTextContents()
      assert.equal(
        options.some((text) => text.includes('测试开发者')),
        false,
      )
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
