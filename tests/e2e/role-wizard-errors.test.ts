import { setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, configure, snapshot, quit } from './workflow-helpers'
import { openRoleEditor, goRoleStep, roleDialog } from './role-helpers'

const variants = [
  {
    english: false,
    title: '中文',
    role: '角色名称',
    identifier: '角色标识',
    responsibility: '职责',
    save: '保存角色配置',
    close: '关闭配置',
    message: '请填写此字段',
    next: '下一步',
  },
  {
    english: true,
    title: '英文',
    role: 'Role name',
    identifier: 'Role identifier',
    responsibility: 'Responsibilities',
    save: 'Save role configuration',
    close: 'Close configuration',
    message: 'Please fill out this field',
    next: 'Next',
  },
]
for (const words of variants)
  test(
    `角色两步表单校验${words.title}：真实拒绝可见、输入保留、修正后显式提交`,
    { timeout: 45000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        if (words.english) {
          await setDisplayPreferences(page, { language: 'en' })
        }
        await openRoleEditor(page)
        const dialog = roleDialog(page)
        const name = dialog.getByLabel(words.role, { exact: true })
        assert.equal(await dialog.getByLabel(words.identifier, { exact: true }).count(), 0)
        await dialog.getByLabel(words.responsibility, { exact: true }).fill('保留的职责')
        await dialog.getByRole('button', { name: words.next, exact: true }).click()
        await dialog.getByText(words.message, { exact: true }).waitFor()
        assert.equal(await name.getAttribute('aria-invalid'), 'true')
        assert.equal(await name.evaluate((element) => document.activeElement === element), true)
        assert.equal((await snapshot(page)).roles.length, 1)
        await name.fill('补齐名称后的角色')
        assert.equal(
          await dialog.getByLabel(words.responsibility, { exact: true }).inputValue(),
          '保留的职责',
        )
        await goRoleStep(page, 1)
        const save = dialog.getByRole('button', { name: words.save, exact: true })
        await save.click()
        await roleDialog(page).locator('.role-health').waitFor()
        const state = await snapshot(page)
        assert.equal(state.roles.length, 2)
        assert.match(
          state.roles.find((role) => role.name === '补齐名称后的角色')?.slug ?? '',
          /^role-[0-9a-f]{8}$/,
        )
        assert.equal((await snapshot(page)).runs.length, 0)
        await roleDialog(page).getByRole('button', { name: words.close, exact: true }).click()
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
