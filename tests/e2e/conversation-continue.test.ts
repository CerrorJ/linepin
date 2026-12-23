import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import { prepareDeliveryFixture } from './delivery-fixture'
import { acceptDelivery } from './delivery-helpers'
import { openConversation, setDisplayPreferences } from './navigation-helpers'
import { launch, quit, snapshot } from './workflow-helpers'

test(
  '已完成的对话继续发消息：历次执行按顺序显示，消息进入同一对话并请求在原会话上再执行一次',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await openConversation(page, fixture.taskId)
      // 退回理由与两次回复都在同一条对话里。
      const transcript = page.locator('.task-detail-content')
      assert.equal(await transcript.getByText(/CONTROLLED_DELIVERY_ONLY/).count(), 2)
      await transcript.getByText('第一版退回原因必须保留', { exact: true }).first().waitFor()
      await acceptDelivery(page)
      const composer = page.getByRole('form', { name: '下次执行输入' })
      await composer
        .getByRole('textbox', { name: '接着说，会沿用之前的上下文和改动', exact: true })
        .waitFor()
      const before = await snapshot(page)
      // 只改模型不会替用户启动执行。
      await composer.getByRole('combobox', { name: '推理强度', exact: true }).selectOption('high')
      const send = composer.getByRole('button', { name: '发送', exact: true })
      assert.equal(await send.isDisabled(), true)
      await composer.getByRole('textbox').fill('再补一段使用说明')
      await send.click()
      await transcript.getByText('再补一段使用说明', { exact: true }).waitFor()
      await page.getByRole('region', { name: '暂时无法开始', exact: true }).waitFor()
      const after = await snapshot(page)
      const task = after.tasks.find((item) => item.id === fixture.taskId)!
      assert.equal(task.status, 'ready')
      assert.equal(task.supplements?.at(-1)?.text, '再补一段使用说明')
      assert.equal(task.engine?.selection?.reasoningEffort, 'high')
      assert.deepEqual(after.runs, before.runs)
      assert.deepEqual(after.acceptances, before.acceptances)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/conversation-continue-zh-light.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.screenshot({ path: '.tmp/evidence/conversation-continue-en-dark.png' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
