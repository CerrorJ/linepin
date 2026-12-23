import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import type { Page } from 'playwright'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'
import { setDisplayPreferences } from './navigation-helpers'

const waitForBuiltins = async (page: Page): Promise<WorkspaceSnapshot> => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const state = await snapshot(page)
    if (state.roles.filter((role) => role.builtin).length === 2) return state
    await page.waitForTimeout(500)
  }
  throw new Error('BUILTIN_EXECUTORS_NOT_CREATED')
}

/** 只运行 CLI 的只读版本探针，不调用模型；需要本机已安装 Claude Code 与 Codex。 */
test(
  '内置角色：启动时为本机 CLI 自动准备，不出现在角色页；新对话不指定角色即直接使用所选 CLI',
  { timeout: 120000, skip: process.env.WEFTPILOT_REAL_BUILTIN !== '1' },
  async () => {
    process.env.LINEPIN_E2E_BUILTIN = '1'
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const state = await waitForBuiltins(page)
      const builtins = state.roles.filter((role) => role.builtin)
      assert.deepEqual(builtins.map((role) => role.name).sort(), ['Claude Code', 'Codex'])
      assert.equal(await page.locator('.role-card').count(), 1, '角色页只列自建角色')

      const form = await openProjectComposer(page)
      const role = form.getByRole('combobox', { name: '角色或团队', exact: true })
      assert.equal(await role.inputValue(), '')
      assert.deepEqual(await role.locator('option').allTextContents(), ['不指定角色', '测试开发者'])
      const cli = form.getByRole('combobox', { name: '执行 CLI', exact: true })
      await cli.selectOption('codex')
      await form.getByLabel('任务目标', { exact: true }).fill('不指定角色的对话')
      await form.getByRole('button', { name: '发送', exact: true }).click()
      await page.getByRole('heading', { name: '不指定角色的对话', exact: true }).waitFor()
      const task = (await snapshot(page)).tasks[0]!
      assert.equal(task.roleId, builtins.find((item) => item.builtin === 'codex')!.id)
      assert.equal(task.engine?.cli, 'codex')
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/builtin-composer.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.locator('.primary-navigation [data-page="roles"]').click()
      await page.screenshot({ path: '.tmp/evidence/builtin-members-en-dark.png' })
      await quit(application)
    } finally {
      delete process.env.LINEPIN_E2E_BUILTIN
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
