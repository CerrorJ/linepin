import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, configure, createTask, quit, snapshot } from './workflow-helpers'
import { navigate } from './navigation-helpers'

test('唯一设置入口：从任务切换显示偏好，返回后保留任务与输入', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    await createTask(page, '设置返回后继续写。', '保留任务上下文')
    const composer = page.getByRole('form', { name: '下次执行输入' })
    await composer.getByRole('textbox').fill('保留原输入')
    assert.equal(await page.getByRole('button', { name: '设置', exact: true }).count(), 1)
    assert.equal(await page.getByRole('button', { name: '任务', exact: true }).count(), 1)
    const before = await snapshot(page)
    await navigate(page, '设置')
    const settings = page.getByRole('region', { name: '设置', exact: true })
    await settings.getByRole('combobox', { name: '语言', exact: true }).selectOption('en')
    await page.getByRole('combobox', { name: 'Appearance', exact: true }).selectOption('dark')
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
    await page.getByRole('button', { name: 'Back to workspace' }).click()
    await page.getByRole('heading', { name: '保留任务上下文', exact: true }).waitFor()
    const input = page.locator('.task-run-composer textarea')
    assert.equal(await input.inputValue(), '保留原输入')
    await page.waitForFunction(
      () => document.activeElement?.getAttribute('data-page') === 'settings',
    )
    assert.deepEqual(await snapshot(page), before)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
