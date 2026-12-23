import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  createTask,
  openProjectComposer,
  quit,
} from './workflow-helpers'
import {
  waitModelProfile,
  openTaskSite,
  navigate,
  openSettingsPage,
  openConversation,
  setDisplayPreferences,
} from './navigation-helpers'
import { openRoleEditor, saveRoleEditor, waitRoleCard } from './role-helpers'

test(
  '真实模型设置拒绝可见：输入校验、接口密钥绑定与中英错误；不调用提供方',
  { timeout: 45000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await openSettingsPage(page, 'models')
      assert.equal(await page.getByRole('combobox', { name: '编辑模型配置' }).count(), 0)
      await page.getByRole('textbox', { name: '配置名称', exact: true }).fill('   ')
      await page.getByRole('button', { name: '创建模型配置', exact: true }).click()
      await page.getByRole('alert').filter({ hasText: 'INPUT_INVALID' }).waitFor()
      assert.equal((await snapshot(page)).models.length, 0)
      await page.getByRole('textbox', { name: '配置名称', exact: true }).fill('合成接口绑定')
      await page.getByRole('combobox', { name: '认证方式', exact: true }).selectOption('custom')
      await page
        .getByRole('textbox', { name: '接口地址', exact: true })
        .fill('http://127.0.0.1:9/v1')
      await page.getByLabel('API 密钥', { exact: true }).fill('synthetic-ui-binding-key')
      await page
        .getByRole('textbox', { name: '模型标识（可选）', exact: true })
        .fill('synthetic-model')
      await page.getByRole('button', { name: '创建模型配置', exact: true }).click()
      await waitModelProfile(page, '合成接口绑定', 1)
      const original = (await snapshot(page)).models[0]!
      await page.getByRole('button', { name: '新建模型配置', exact: true }).click()
      assert.equal(
        await page.getByRole('textbox', { name: '配置名称', exact: true }).inputValue(),
        '',
      )
      await page.getByRole('button', { name: '取消', exact: true }).click()
      await page.getByRole('button', { name: '编辑 合成接口绑定', exact: true }).click()
      await page
        .getByRole('textbox', { name: '接口地址', exact: true })
        .fill('http://127.0.0.1:10/v1')
      await page.getByRole('button', { name: '保存新版本', exact: true }).click()
      const alert = page.getByRole('alert').filter({ hasText: 'MODEL_CREDENTIAL_REQUIRED' })
      await alert.waitFor()
      assert.equal(
        await alert.evaluate((element) => {
          const bounds = element.getBoundingClientRect()
          return (
            document.activeElement === element && bounds.top >= 0 && bounds.bottom <= innerHeight
          )
        }),
        true,
      )
      assert.equal(
        await page.getByRole('textbox', { name: '接口地址', exact: true }).inputValue(),
        'http://127.0.0.1:10/v1',
      )
      assert.deepEqual((await snapshot(page)).models, [original])
      await application
        .browserWindow(page)
        .then((native) => native.evaluate((window) => window.setContentSize(700, 820)))
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.getByRole('button', { name: 'Edit 合成接口绑定', exact: true }).click()
      await page
        .getByRole('textbox', { name: 'Endpoint URL', exact: true })
        .fill('http://127.0.0.1:10/v1')
      await page.getByRole('button', { name: 'Save new version', exact: true }).click()
      await alert.waitFor()
      assert.doesNotMatch(await alert.innerText(), /Error invoking|workflow:|too_small/)
      assert.match(await alert.innerText(), /secure credentials/i)
      assert.equal((await snapshot(page)).runs.length, 0)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('真实待执行任务负责人读取最新角色名称，旧版本配置保持原值', { timeout: 45000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    // 选过的角色会留在项目草稿里，随后的新对话沿用它。
    const composer = await openProjectComposer(page)
    await composer
      .getByRole('combobox', { name: '角色或团队', exact: true })
      .selectOption({ label: '测试开发者' })
    await createTask(page, '只保存任务，不调用CLI。', '负责人版本验证')
    const state = await snapshot(page)
    const original = state.roles[0]!
    // 尚未执行的对话在“执行成员”里读取角色当前名称。
    await openTaskSite(page)
    const members = page.locator('.execution-members')
    await members.getByText(original.name).first().waitFor()
    await navigate(page, '角色管理')
    await openRoleEditor(page, original.id)
    await page.getByRole('textbox', { name: '角色名称', exact: true }).fill('新名称开发者')
    await saveRoleEditor(page)
    await waitRoleCard(page, '新名称开发者', 2)
    await openConversation(page, state.tasks[0]!.id)
    await members.getByText('新名称开发者').first().waitFor()
    const after = await snapshot(page)
    assert.deepEqual(
      after.roles.find((role) => role.id === original.id && role.version === 1),
      original,
    )
    assert.equal(after.tasks[0]!.roleId, original.id)
    assert.equal(after.runs.length, 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
