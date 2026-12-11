import { openProjectChats } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { prepareDeliveryFixture } from './delivery-fixture'
import { checkAcceptanceCriteria, openDeliveryReview } from './delivery-helpers'
import { launch, quit, snapshot } from './workflow-helpers'

const saveProfiles = (page: Page) =>
  page.evaluate(async () => {
    for (const cli of ['codex', 'claude'] as const)
      await window.weftpilot!.workflow.saveModel({
        key: crypto.randomUUID(),
        input: {
          expectedVersion: 0,
          name: `受控 ${cli} 配置`,
          cli,
          provider: 'cli-managed',
          model: `${cli}-controlled-model`,
          baseUrl: '',
          credentialRef: null,
          reasoningEffort: '',
        },
      })
  })

const openTask = async (page: Page, taskId: string) => {
  await openProjectChats(page)
  await page.locator(`[data-task-id="${taskId}"]`).click()
  return page.getByRole('form', { name: '下次执行输入' })
}

test(
  '实际窗口的任务补充和模型选择可重启恢复，并进入下一次执行预检',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    let application = await launch(fixture.data)
    try {
      let page = await application.firstWindow()
      await saveProfiles(page)
      const before = await snapshot(page)
      const profile = before.models.find((item) => item.cli === 'codex')!
      const expected = `${profile.id}@${profile.version}`
      let composer = await openTask(page, fixture.taskId)
      const picker = composer.getByRole('combobox', { name: '下次执行模型' })
      await picker.selectOption(expected)
      assert.equal(await picker.getByText(/受控 claude 配置/).count(), 0)
      const note = '下次核对当前项目的 CSV 字段。'
      await composer.getByRole('textbox', { name: '补充给下次执行' }).fill(note)
      await composer.getByRole('button', { name: '保存给下次' }).click()
      await composer.getByRole('status').filter({ hasText: '已保存给下次执行' }).waitFor()
      await page.locator('.task-supplement-message').getByText(note, { exact: true }).waitFor()
      await page
        .locator('.task-supplement-message')
        .getByText('供后续执行', { exact: true })
        .waitFor()
      assert.deepEqual((await snapshot(page)).runs, before.runs)

      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      composer = await openTask(page, fixture.taskId)
      assert.equal(await composer.getByRole('combobox').inputValue(), expected)
      await page.locator('.task-supplement-message').getByText(note, { exact: true }).waitFor()
      const delivery = await openDeliveryReview(page)
      await checkAcceptanceCriteria(delivery)
      await delivery.getByRole('textbox', { name: '验收备注 / 退回原因' }).fill('验证下次输入预检')
      await delivery.getByRole('button', { name: '退回并保留原因' }).click()
      await page.getByRole('button', { name: '创建新 Run 重试' }).click()
      const preflight = page.getByRole('dialog', { name: '执行前检查' })
      await preflight.getByText('codex-controlled-model', { exact: true }).waitFor()
      await preflight.locator('.preflight-member summary').click()
      await preflight.getByText(note, { exact: true }).waitFor()
      await preflight.getByRole('button', { name: '取消', exact: true }).click()
      assert.deepEqual((await snapshot(page)).runs, before.runs)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
