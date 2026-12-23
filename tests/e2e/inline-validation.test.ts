import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Locator } from 'playwright'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  quit,
  openTaskComposer,
} from './workflow-helpers'
import { setDisplayPreferences } from './navigation-helpers'
import { chooseMemberAction } from './role-helpers'

const variants = [
  {
    language: 'zh-CN',
    action: '复制配置',
    dialog: '复制角色配置',
    name: '副本名称',
    slug: '副本标识',
    submit: '复制为未启用角色',
    missing: '请填写此字段',
    format: '请使用小写字母、数字与连字符',
  },
  {
    language: 'en',
    action: 'Copy configuration',
    dialog: 'Copy role configuration',
    name: 'Copy name',
    slug: 'Copy identifier',
    submit: 'Create disabled copy',
    missing: 'Please fill out this field',
    format: 'Use lowercase letters, numbers, and hyphens',
  },
] as const

const hints = (scope: Locator) => scope.locator('.field-validation-error').allTextContents()

/** 字段自身的监听器排在全局处理之后；未被取消的 invalid 会弹出浏览器原生气泡。 */
const watchNativeBubble = (field: Locator) =>
  field.evaluate((element) => {
    element.addEventListener('invalid', (event) => {
      element.dataset.nativeBubble = String(!event.defaultPrevented)
    })
  })

for (const words of variants)
  test(
    `普通表单内联校验（${words.language}）：逐项提示、聚焦首个错误、修正后可提交`,
    { timeout: 60000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        await setDisplayPreferences(page, { language: words.language })
        await chooseMemberAction(page.locator('.role-card').first(), words.action)
        const dialog = page.getByRole('dialog', { name: words.dialog, exact: true })
        const name = dialog.locator('input[name="name"]')
        const slug = dialog.locator('input[name="slug"]')
        const submit = dialog.getByRole('button', { name: words.submit, exact: true })
        await watchNativeBubble(name)
        await name.fill('')
        await slug.fill('Not Valid')
        await submit.click()
        await dialog.getByText(words.format, { exact: true }).waitFor()
        assert.deepEqual(await hints(dialog), [words.missing, words.format])
        assert.equal(await name.getAttribute('data-native-bubble'), 'false')
        await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'name')
        assert.equal((await snapshot(page)).roles.length, 1)

        await name.fill('修正后的副本')
        assert.deepEqual(await hints(dialog), [words.format])
        assert.equal(await name.getAttribute('aria-invalid'), null)
        // 同一次执行内读取焦点：聚焦若被延后，慢机器上提示会先于焦点出现。
        const focused = await submit.evaluate((button: HTMLButtonElement) => {
          button.focus()
          button.click()
          return document.activeElement?.getAttribute('name')
        })
        assert.equal(focused, 'slug')
        assert.deepEqual(await hints(dialog), [words.format])
        await slug.fill('fixed-copy')
        await submit.click()
        await dialog.waitFor({ state: 'hidden' })
        assert.ok((await snapshot(page)).roles.some((role) => role.slug === 'fixed-copy'))
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )

test('新对话空内容按回车给出提示，点示例代填后提示消失', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    const form = await openTaskComposer(page)
    const goal = form.locator('textarea[name="goal"]')
    await goal.press('Enter')
    await form.getByText('请填写此字段', { exact: true }).waitFor()
    await form.locator('.example-prompts button').first().click()
    await form.locator('.field-validation-error').waitFor({ state: 'detached' })
    assert.equal(await goal.getAttribute('aria-invalid'), null)
    assert.equal((await snapshot(page)).tasks.length, 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
