import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import type { ElectronApplication } from 'playwright'
import { prepareDeliveryFixture } from './delivery-fixture'
import { acceptDelivery } from './delivery-helpers'
import { openConversation } from './navigation-helpers'
import { launch, quit } from './workflow-helpers'

/** 受控的模型列表；窗口用例不启动本机 CLI。 */
const stubModels = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    ipcMain.removeHandler('workflow:checkCli')
    ipcMain.handle('workflow:checkCli', (_event, input: { cli: string; check: string }) => ({
      ...input,
      checkedAt: new Date().toISOString(),
      state: 'passed',
      code: 'CLI_MODELS_READ',
      processState: 'confirmed_ended',
      accountScope: 'cli-default-account',
      modelConnection: 'unverified',
      models: [
        { id: 'wide', name: 'Wide', efforts: ['low', 'ultra'], isDefault: true },
        { id: 'narrow', name: 'Narrow', efforts: ['low', 'medium'] },
        { id: 'fixed', name: 'Fixed', efforts: [] },
      ],
    }))
  })

test('推理强度只列所选模型支持的档位，换模型后清除不支持的强度', { timeout: 60000 }, async () => {
  const fixture = await prepareDeliveryFixture()
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    page.setDefaultTimeout(10000)
    await stubModels(application)
    await openConversation(page, fixture.taskId)
    // 待验收时输入框不可用；验收后才能为下次执行选择模型。
    await acceptDelivery(page)
    const model = page.getByRole('combobox', { name: '模型', exact: true })
    const effort = page.getByRole('combobox', { name: '推理强度', exact: true })
    const efforts = () =>
      effort
        .locator('option')
        .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value))
    // 尚未读取列表时提供通用档位和读取入口。
    assert.deepEqual(await efforts(), ['', 'low', 'medium', 'high', 'xhigh', 'max', '$read'])
    await effort.selectOption('$read')
    await model.locator('option[value="model:wide"]').waitFor({ state: 'attached' })
    await model.selectOption('model:wide')
    assert.deepEqual(await efforts(), ['', 'low', 'ultra'])
    await effort.selectOption('ultra')
    await mkdir('.tmp/evidence', { recursive: true })
    await page.screenshot({ path: '.tmp/evidence/model-efforts.png' })
    await model.selectOption('model:narrow')
    assert.deepEqual(await efforts(), ['', 'low', 'medium'])
    assert.equal(await effort.inputValue(), '')
    await model.selectOption('model:fixed')
    assert.deepEqual(await efforts(), [''])
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
