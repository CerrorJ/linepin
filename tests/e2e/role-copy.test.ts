import { setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { prepareDeliveryFixture } from './delivery-fixture'
import { launch, snapshot, quit, createFixture, configure } from './workflow-helpers'
import { chooseMemberAction, waitRoleCard } from './role-helpers'

test(
  '受控历史夹具+真实复制：唯一标识拒绝保留，双提交仅一个副本且直接可用，原Run不变并重启保留',
  { timeout: 90000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    let application = await launch(fixture.data)
    try {
      let page = await application.firstWindow()
      await page.locator('.primary-navigation [data-page="roles"]').click()
      const before = await snapshot(page)
      const source = before.roles.find((role) => role.id === fixture.roleId)!
      await chooseMemberAction(page.locator(`[data-role-id="${source.id}"]`), '复制配置')
      const dialog = page.getByRole('dialog', { name: '复制角色配置', exact: true })
      await dialog.getByRole('textbox', { name: '副本名称', exact: true }).fill('独立配置副本')
      await dialog.getByRole('textbox', { name: '副本标识', exact: true }).fill(source.slug!)
      await dialog.getByRole('button', { name: '复制角色', exact: true }).click()
      await dialog.getByRole('alert').filter({ hasText: 'ROLE_IDENTIFIER_TAKEN' }).waitFor()
      assert.equal(
        await dialog.getByRole('textbox', { name: '副本名称', exact: true }).inputValue(),
        '独立配置副本',
      )
      assert.deepEqual(await snapshot(page), before)
      await dialog
        .getByRole('textbox', { name: '副本标识', exact: true })
        .fill('independent-ui-copy')
      // 两次原生表单提交走真实事件及IPC；pending守卫不能只依赖下一次React重绘。
      await dialog.locator('form').evaluate((element) => {
        const form = element as HTMLFormElement
        form.requestSubmit()
        form.requestSubmit()
      })
      await dialog.waitFor({ state: 'hidden' })
      await waitRoleCard(page, '独立配置副本', 1)
      const after = await snapshot(page)
      const copied = after.roles.find((role) => role.name === '独立配置副本')!
      assert.equal(after.roles.length, before.roles.length + 1)
      assert.notEqual(copied.id, source.id)
      assert.equal(copied.feishuBinding, null)
      assert.deepEqual(
        {
          ...copied,
          id: source.id,
          name: source.name,
          slug: source.slug,
          createdAt: source.createdAt,
        },
        { ...source, feishuBinding: null },
      )
      assert.deepEqual(after.runs, before.runs)
      assert.deepEqual(after.tasks, before.tasks)
      assert.deepEqual(after.deliveries, before.deliveries)
      assert.deepEqual(
        after.roles.find((role) => role.id === source.id),
        source,
      )
      await page.waitForFunction(
        (id) => document.activeElement?.closest('.role-card')?.getAttribute('data-role-id') === id,
        copied.id,
      )
      await page
        .locator(`[data-role-id="${copied.id}"]`)
        .getByText('可用', { exact: true })
        .waitFor()
      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      await page.locator('.primary-navigation [data-page="roles"]').click()
      await waitRoleCard(page, '独立配置副本', 1)
      const restored = await snapshot(page)
      assert.deepEqual(restored.roles, after.roles)
      assert.deepEqual(restored.runs, before.runs)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '英文复制冻结源版本：外部改版明确拒绝、输入保留、取消回源，额外启用字段被命名IPC拒绝',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const source = (await snapshot(page)).roles[0]!
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      const card = page.locator(`[data-role-id="${source.id}"]`)
      await chooseMemberAction(card, 'Copy configuration')
      const dialog = page.getByRole('dialog', { name: 'Copy role configuration', exact: true })
      await dialog.getByRole('textbox', { name: 'Copy name', exact: true }).fill('保留的副本输入')
      await dialog
        .getByRole('textbox', { name: 'Copy identifier', exact: true })
        .fill('stale-source-copy')
      await page.evaluate(
        (id) =>
          window.weftpilot!.workflow.saveRole({
            key: crypto.randomUUID(),
            input: {
              id,
              expectedVersion: 1,
              name: '外部新版来源',
              responsibility: '保持新版',
              cli: 'codex',
              model: '',
              permission: 'read-only',
            },
          }),
        source.id,
      )
      const before = await snapshot(page)
      await dialog.getByRole('button', { name: 'Copy role', exact: true }).click()
      await dialog.getByRole('alert').filter({ hasText: 'VERSION_CONFLICT' }).waitFor()
      assert.equal(
        await dialog.getByRole('textbox', { name: 'Copy name', exact: true }).inputValue(),
        '保留的副本输入',
      )
      assert.equal(
        await dialog.getByRole('textbox', { name: 'Copy identifier', exact: true }).inputValue(),
        'stale-source-copy',
      )
      assert.deepEqual(await snapshot(page), before)
      await page.keyboard.press('Escape')
      assert.equal(
        await card
          .locator('.menu-trigger')
          .evaluate((element) => element === document.activeElement),
        true,
      )
      const rejected = await page.evaluate(async (id) => {
        try {
          await Reflect.apply(window.weftpilot!.workflow.copyRole, null, [
            {
              key: crypto.randomUUID(),
              input: {
                sourceRoleId: id,
                expectedSourceVersion: 2,
                name: 'invalid',
                slug: 'injected-copy',
                enabled: true,
              },
            },
          ])
          return 'UNEXPECTED_SUCCESS'
        } catch (error) {
          return String(error)
        }
      }, source.id)
      assert.match(rejected, /INPUT_INVALID/)
      assert.deepEqual(await snapshot(page), before)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
