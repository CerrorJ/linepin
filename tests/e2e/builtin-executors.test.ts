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
  '内置执行者：启动时为本机 CLI 自动准备，成员页置顶且不可编辑，新对话分组并默认选中 Claude Code',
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
      for (const role of builtins) {
        const readiness = state.roleReadiness.find((item) => item.roleId === role.id)
        assert.equal(readiness?.enabled, true)
      }

      const cards = page.locator('.role-card-grid .role-card')
      await page.locator('.role-card.builtin').first().waitFor()
      assert.match((await cards.first().getAttribute('class')) ?? '', /builtin/)
      const claude = page.locator('.role-card.builtin', { hasText: 'Claude Code' })
      await claude.getByText('内置', { exact: true }).waitFor()
      assert.equal(await claude.getByRole('button', { name: /编辑角色配置/ }).count(), 0)
      await claude.locator('.menu-trigger').click()
      await claude.getByRole('menuitem', { name: '复制配置', exact: true }).waitFor()
      await page.keyboard.press('Escape')

      const form = await openProjectComposer(page)
      const select = form.getByRole('combobox', { name: '执行者', exact: true })
      const claudeId = builtins.find((role) => role.cli === 'claude')!.id
      assert.equal(await select.inputValue(), claudeId)
      assert.deepEqual(
        await select
          .locator('optgroup')
          .evaluateAll((groups) => groups.map((group) => (group as HTMLOptGroupElement).label)),
        ['内置', '自定义角色'],
      )
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/builtin-composer.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.locator('.primary-navigation [data-page="roles"]').click()
      await page.locator('.role-card.builtin').getByText('Built-in').first().waitFor()
      await page.screenshot({ path: '.tmp/evidence/builtin-members-en-dark.png' })
      await quit(application)
    } finally {
      delete process.env.LINEPIN_E2E_BUILTIN
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
