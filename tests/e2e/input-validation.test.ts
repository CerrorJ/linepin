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
import { setDisplayPreferences } from './navigation-helpers'

const locales = [
  {
    english: false,
    language: '中文',
    tasks: '任务',
    title: '创建任务',
    goal: '任务目标',
    submit: '发送',
    error: /请检查必填项/,
  },
  {
    english: true,
    language: '英文',
    tasks: 'Tasks',
    title: 'Create task',
    goal: 'Goal',
    submit: 'Send',
    error: /Check required fields/,
  },
]

for (const locale of locales) {
  test(
    `真实任务输入拒绝：${locale.language}可读提示与表单输入保留`,
    { timeout: 45000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        if (locale.english) {
          await setDisplayPreferences(page, { language: 'en' })
        }
        const dialog = await openTaskComposer(page)
        const goal = dialog.getByRole('textbox', {
          name: locale.goal,
          exact: true,
        })
        await goal.fill('   ')
        await dialog.getByRole('button', { name: locale.submit, exact: true }).click()
        const alert = dialog.getByRole('alert')
        await alert.filter({ hasText: 'INPUT_INVALID' }).waitFor()
        assert.equal(
          await alert.evaluate((element) => {
            const bounds = element.getBoundingClientRect()
            return (
              document.activeElement === element && bounds.top >= 0 && bounds.bottom <= innerHeight
            )
          }),
          true,
        )
        assert.match(await alert.innerText(), locale.error)
        assert.doesNotMatch(await alert.innerText(), /Error invoking|too_small|Zod|workflow:/)
        assert.equal(await goal.inputValue(), '   ')
        assert.equal((await snapshot(page)).tasks.length, 0)
        assert.equal((await snapshot(page)).runs.length, 0)
        // 新对话页没有“取消”按钮，Esc 离开。
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'detached' })
        await openTaskComposer(page)
        await dialog.waitFor()
        assert.equal(await dialog.getByRole('alert').count(), 0, '新表单不能带入上次提交错误')
        await page.keyboard.press('Escape')
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
}
