import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { test } from 'node:test'
import { setDisplayPreferences } from './navigation-helpers'
import { createFixture, launchWithCli, quit, waitForSnapshot } from './workflow-helpers'

/** 按 Codex 的事件格式回复，验证从发送到显示的整条路径；不调用真实 CLI，也不访问网络。 */
const scriptedCodex = async (directory: string): Promise<NodeJS.ProcessEnv> => {
  const tools = join(directory, 'scripted-cli')
  await mkdir(tools, { recursive: true })
  const events = [
    { type: 'thread.started', thread_id: '01900000-0000-7000-8000-000000000001' },
    { type: 'item.completed', item: { id: 'a', type: 'agent_message', text: '受控回复：已完成' } },
    {
      type: 'turn.completed',
      usage: { input_tokens: 12000, cached_input_tokens: 2000, output_tokens: 345 },
    },
  ]
  const lines = events.map((event) => `printf '%s\\n' '${JSON.stringify(event)}'`).join('\n')
  await writeFile(
    join(tools, 'codex'),
    `#!/bin/sh\ncase "$*" in *exec*) ;; *) exit 1 ;; esac\ncat > /dev/null\n${lines}\n`,
    { mode: 0o755 },
  )
  await writeFile(join(tools, 'claude'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const path = [tools, process.env.PATH ?? ''].join(delimiter)
  return { PATH: path }
}

test(
  '没有项目也能直接对话：发送即在默认工作目录执行，回复下显示用量；侧栏与项目目录各归其位',
  { timeout: 60000, skip: process.platform === 'win32' },
  async () => {
    const fixture = await createFixture()
    const application = await launchWithCli(fixture.data, await scriptedCodex(fixture.directory))
    try {
      const page = await application.firstWindow()
      await page.getByRole('button', { name: '直接开始对话', exact: true }).click()
      const form = page.getByRole('region', { name: '新建对话', exact: true })
      const place = form.getByRole('combobox', { name: '在哪里执行', exact: true })
      assert.equal(await place.inputValue(), 'direct')
      const scope = form.getByText('默认工作目录 · 可修改文件和运行命令', { exact: true })
      assert.equal(await scope.isVisible(), false, '权限说明默认收起')
      await form.getByRole('button', { name: '权限说明', exact: true }).click()
      await scope.waitFor()
      await page.keyboard.press('Escape')
      await scope.waitFor({ state: 'hidden' })
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/direct-composer-zh-light.png' })
      await form.getByRole('combobox', { name: '执行 CLI', exact: true }).selectOption('codex')
      await form.getByLabel('任务目标', { exact: true }).fill('查一下今天的待办')
      await form.getByRole('button', { name: '发送', exact: true }).click()
      await page.getByRole('heading', { name: '查一下今天的待办', exact: true }).waitFor()
      const state = await waitForSnapshot({
        page,
        timeout: 20000,
        predicate: (item) => item.runs[0]?.status === 'succeeded',
      })
      const project = state.projects[0]!
      assert.deepEqual([state.projects.length, project.isDefault], [1, true])
      assert.equal(project.repositoryPath, join(fixture.data, 'kernel', 'workspace'))
      await page.getByText('受控回复：已完成', { exact: true }).waitFor()
      await page.getByText('会话累计 12.3K tokens', { exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/direct-conversation-zh-light.png' })

      const group = page.locator(`[data-sidebar-project-id="${project.id}"]`)
      await group.locator('.sidebar-project-open').getByText('默认工作目录').waitFor()
      await page.locator('.sidebar-projects-link').click()
      await page.getByRole('heading', { name: '还没有项目', exact: true }).waitFor()
      assert.equal(await page.locator('.project-card-main').count(), 0)

      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await group.locator('.sidebar-project-task').click()
      await page.getByText('Session total: 12.3K tokens', { exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/direct-conversation-en-dark.png' })
      await group.getByRole('button', { name: 'Default workspace', exact: true }).click()
      await page.getByRole('combobox', { name: 'Where to run', exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/direct-composer-en-dark.png' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
