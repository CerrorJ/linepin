import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import type { ElectronApplication } from 'playwright'
import { createFixture, launchWithCli, quit, waitForSnapshot } from './workflow-helpers'

const options = { timeout: 60000, skip: process.platform === 'win32' }
const events = [
  { type: 'thread.started', thread_id: '01900000-0000-7000-8000-000000000001' },
  { type: 'item.completed', item: { id: 'a', type: 'agent_message', text: 'DONE' } },
  { type: 'turn.completed' },
]

/** 受控 CLI 等到放行文件出现才结束，保证文字一定写在执行期间。 */
const gatedCodex = async (directory: string) => {
  const tools = join(directory, 'tools')
  await mkdir(tools)
  const script = `#!/bin/sh
case "$*" in *exec*) ;; *) exit 1 ;; esac
echo "$*" > "$(dirname "$0")/prompt"
cat >> "$(dirname "$0")/prompt"
for i in $(seq 1 200); do
  test -e "$(dirname "$0")/release" && break
  sleep 0.1
done
${events.map((event) => `printf '%s\\n' '${JSON.stringify(event)}'`).join('\n')}
`
  await writeFile(join(tools, 'codex'), script, { mode: 0o755 })
  return {
    env: { PATH: tools + delimiter + process.env.PATH },
    release: () => writeFile(join(tools, 'release'), ''),
    prompt: () => readFile(join(tools, 'prompt'), 'utf8'),
  }
}

/** 第一次提交修改意见时模拟失败，之后恢复原处理。 */
const failReviewOnce = (application: ElectronApplication) =>
  application.evaluate(({ ipcMain }) => {
    type Handler = Parameters<typeof ipcMain.handle>[1]
    const channel = 'workflow:acceptDelivery'
    const original = (
      ipcMain as unknown as { _invokeHandlers: Map<string, Handler> }
    )._invokeHandlers.get(channel)
    if (!original) throw new Error('ACCEPT_DELIVERY_HANDLER_REQUIRED')
    ipcMain.removeHandler(channel)
    ipcMain.handle(channel, () => {
      ipcMain.removeHandler(channel)
      ipcMain.handle(channel, original)
      throw new Error('SYNTHETIC_REVIEW_FAILURE')
    })
  })

test('执行中写的草稿在执行结束后仍在，提交失败保留，成功后清空且不再出现', options, async () => {
  const fixture = await createFixture()
  const codex = await gatedCodex(fixture.directory)
  const app = await launchWithCli(fixture.data, codex.env)
  try {
    const page = await app.firstWindow()
    await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
    const form = page.getByRole('region', { name: '新建对话', exact: true })
    await form.locator('select[name=cli]').selectOption('codex')
    await form.getByLabel('任务目标', { exact: true }).fill('写一份说明')
    await form.getByRole('button', { name: '发送', exact: true }).click()
    await waitForSnapshot({
      page,
      timeout: 16000,
      predicate: (state) => state.runs[0]?.status === 'running',
    })
    const composer = page.locator('.task-run-composer')
    const text = composer.locator('textarea')
    await text.fill('再补一个例子')
    assert.equal(await composer.getAttribute('data-mode'), 'queue')

    await codex.release()
    const reviewing = page.locator('.task-run-composer[data-mode=revise]')
    await reviewing.waitFor({ timeout: 16000 })
    assert.equal(await text.inputValue(), '再补一个例子')

    await failReviewOnce(app)
    const submit = composer.getByRole('button', { name: '要求修改并继续', exact: true })
    await submit.click()
    await composer.getByText('提交未确认，输入已保留', { exact: true }).waitFor()
    assert.equal(await text.inputValue(), '再补一个例子')

    await submit.click()
    await waitForSnapshot({
      page,
      timeout: 16000,
      predicate: (state) => state.runs.length === 2 && state.runs[1]?.status === 'succeeded',
    })
    assert.match(await codex.prompt(), /再补一个例子/)
    await reviewing.waitFor({ timeout: 16000 })
    assert.equal(await text.inputValue(), '')
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
