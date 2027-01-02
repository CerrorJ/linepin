import { openConversation } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { prepareDeliveryFixture } from './delivery-fixture'
import { openDeliveryReview } from './delivery-helpers'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'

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
  await openConversation(page, taskId)
  return page.getByRole('form', { name: '下次执行输入' })
}

test(
  '启动被阻止后取消：空着发送即重新检查，补充和模型选择随发送保存，可重启恢复且不创建 Run',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    let application = await launch(fixture.data)
    try {
      let page = await configure(application, fixture.repository)
      await saveProfiles(page)
      const form = await openProjectComposer(page)
      await form.getByRole('combobox', { name: '执行 CLI', exact: true }).selectOption('codex')
      await form.getByLabel('任务目标').fill('核对 CSV 字段')
      await form.getByRole('button', { name: '发送', exact: true }).click()
      const blocked = page.getByRole('region', { name: '暂时无法开始' })
      await blocked.getByRole('alert').waitFor()
      await blocked.getByRole('button', { name: '取消', exact: true }).click()
      await page.locator('.composer-actions').getByRole('button', { name: '开始执行' }).waitFor()
      // 重新检查时直接进入“正在检查”，不能先闪出没有原因的阻塞卡片。
      await page.evaluate(() => {
        const scope = window as typeof window & { __unexplained?: number }
        scope.__unexplained = 0
        new MutationObserver(() => {
          const card = document.querySelector('.inline-launch-blocked')
          if (card && !card.querySelector('[role="alert"]')) scope.__unexplained!++
        }).observe(document.body, { childList: true, subtree: true })
      })
      await page.locator('.composer-actions').getByRole('button', { name: '开始执行' }).click()
      await blocked.getByRole('alert').waitFor()
      assert.equal(await page.evaluate('window.__unexplained'), 0)
      await blocked.getByRole('button', { name: '取消', exact: true }).click()
      await page.locator('.composer-actions').getByRole('button', { name: '开始执行' }).waitFor()
      const before = await snapshot(page)
      const taskId = before.tasks[0]!.id
      const profile = before.models.find((item) => item.cli === 'codex')!
      const expected = `profile:${profile.id}@${profile.version}`
      let composer = page.getByRole('form', { name: '下次执行输入' })
      // 对话建立后 CLI 固定，只能换模型和推理强度。
      assert.equal(await composer.locator('select[name="cli"]').count(), 0)
      const picker = composer.getByRole('combobox', { name: '模型', exact: true })
      // 空输入框里按回车不启动执行，只有点按钮才会。
      await composer.getByRole('textbox').press('Enter')
      assert.equal(await page.locator('.inline-launch-progress').count(), 0)
      assert.equal(await blocked.count(), 0)
      await picker.selectOption(expected)
      assert.equal(await picker.getByText(/受控 claude 配置/).count(), 0)
      await composer.getByRole('combobox', { name: '推理强度', exact: true }).selectOption('high')
      const note = '下次核对当前项目的 CSV 字段。'
      await composer.getByRole('textbox', { name: '点发送开始执行，也可以先补充要求' }).fill(note)
      assert.equal(await page.getByRole('button', { name: '保存给下次' }).count(), 0)
      await composer.getByRole('button', { name: '发送', exact: true }).click()
      await blocked.getByRole('alert').waitFor()
      await page.locator('.task-supplement-message').getByText(note, { exact: true }).waitFor()
      assert.equal((await snapshot(page)).runs.length, 0)

      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      composer = await openTask(page, taskId)
      const restored = composer.getByRole('combobox', { name: '模型', exact: true })
      assert.equal(await restored.inputValue(), expected)
      const effort = composer.getByRole('combobox', { name: '推理强度', exact: true })
      assert.equal(await effort.inputValue(), 'high')
      await page.locator('.task-supplement-message').getByText(note, { exact: true }).waitFor()
      assert.equal((await snapshot(page)).runs.length, 0)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('待决定的交付：输入框切换为要求修改，验收栏只保留验收通过', { timeout: 60000 }, async () => {
  const fixture = await prepareDeliveryFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    const before = await snapshot(page)
    const composer = await openTask(page, fixture.taskId)
    await composer.getByRole('textbox', { name: '说明要修改什么' }).waitFor()
    assert.equal(
      await composer.getByRole('combobox', { name: '模型', exact: true }).isDisabled(),
      true,
    )
    assert.equal(await composer.getByRole('button', { name: '要求修改并继续' }).isDisabled(), true)
    const card = await openDeliveryReview(page)
    assert.equal(await card.getByRole('button').count(), 1)
    await card.getByRole('button', { name: '验收通过' }).waitFor()
    assert.deepEqual((await snapshot(page)).runs, before.runs)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
