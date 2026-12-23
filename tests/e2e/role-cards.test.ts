import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'
import { chooseMemberAction, roleDialog } from './role-helpers'
import { prepareDeliveryFixture } from './delivery-fixture'
import { overlayLegacyTrials } from './legacy-trial-overlay'
import { setDisplayPreferences } from './navigation-helpers'

test(
  '角色保存即可用：停用与恢复不写新版本和执行，升级前的试运行只作历史查看',
  { timeout: 60000 },
  async () => {
    const fixture = await prepareDeliveryFixture()
    const application = await launch(fixture.data)
    try {
      const page = await application.firstWindow()
      await page.locator('.primary-navigation [data-page="roles"]').click()
      const card = page.locator(`[data-role-id="${fixture.roleId}"]`)
      await card.getByText('可用', { exact: true }).waitFor()
      await card.getByRole('button', { name: '编辑角色配置 · 固定历史角色', exact: true }).click()
      await roleDialog(page).getByRole('textbox', { name: '角色名称', exact: true }).waitFor()
      await roleDialog(page).getByRole('button', { name: '取消', exact: true }).last().click()
      const before = await snapshot(page)
      await chooseMemberAction(card, '停用')
      await card.getByText('已停用', { exact: true }).waitFor()
      await chooseMemberAction(card, '恢复使用')
      await card.getByText('可用', { exact: true }).waitFor()
      const after = await snapshot(page)
      assert.deepEqual(after.runs, before.runs)
      assert.deepEqual(after.roles, before.roles)

      // 没有旧试运行时不显示历史入口。
      await card.locator('.menu-trigger').click()
      await card.getByRole('menuitem', { name: '复制配置', exact: true }).waitFor()
      assert.equal(await card.getByRole('menuitem', { name: '历史试运行' }).count(), 0)
      await page.keyboard.press('Escape')
      await overlayLegacyTrials(application, fixture.roleId)
      await card.getByText('有状态未知的旧试运行').waitFor()
      await chooseMemberAction(card, '历史试运行')
      const history = page.getByRole('dialog', { name: '历史试运行', exact: true })
      await history.locator('.role-trial-record').nth(1).waitFor()
      assert.equal(await history.locator('.role-trial-record').count(), 2)
      await history.locator('.role-trial-record').getByRole('button').first().click()
      const record = page.getByRole('dialog', { name: '执行记录快照', exact: true })
      await record.waitFor()
      assert.equal(await record.getByRole('button', { name: '验收通过' }).count(), 0)
      await page.keyboard.press('Escape')
      await record.waitFor({ state: 'hidden' })
      assert.equal(await history.isVisible(), true)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

for (const words of [
  {
    language: 'zh-CN',
    theme: 'light',
    role: '角色或团队',
    blocked: '角色「测试开发者」已停用',
    resume: '恢复使用并继续',
    off: '停用',
  },
  {
    language: 'en',
    theme: 'dark',
    role: 'Role or team',
    blocked: 'Role “测试开发者” is disabled',
    resume: 'Enable and continue',
    off: 'Disable',
  },
] as const)
  test(
    `停用的角色${words.language}：新对话不再列出，已有对话开始时可原位恢复并继续`,
    { timeout: 60000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        const role = (await snapshot(page)).roles[0]!
        await setDisplayPreferences(page, words)
        const composer = await openProjectComposer(page)
        const roles = composer.getByRole('combobox', { name: words.role, exact: true })
        await roles.selectOption(role.id)
        await composer.getByRole('textbox').first().fill('停用后继续')
        await composer.locator('button[type="submit"]').click()
        const blocked = page.locator('.inline-launch-blocked')
        await blocked.waitFor()
        await blocked.getByRole('button', { name: /^(取消|Cancel)$/ }).click()

        await page.locator('.primary-navigation [data-page="roles"]').click()
        await chooseMemberAction(page.locator(`[data-role-id="${role.id}"]`), words.off)
        await page
          .locator('.role-card-status')
          .getByText(/^(已停用|Disabled)$/)
          .waitFor()
        await openProjectComposer(page)
        assert.equal(await roles.locator(`option[value="${role.id}"]`).count(), 0)

        await page.locator('.sidebar-project-task').getByText('停用后继续').click()
        await page.locator('.run-controls button').click()
        await blocked.getByRole('heading', { name: words.blocked, exact: true }).waitFor()
        await mkdir('.tmp/evidence', { recursive: true })
        await page.screenshot({ path: `.tmp/evidence/role-disabled-${words.language}.png` })
        await blocked.getByRole('button', { name: words.resume, exact: true }).click()
        // 恢复后自动重新检查；受控用例在最后一步拦住，不调用 CLI。
        await blocked.getByRole('alert').waitFor()
        const state = await snapshot(page)
        assert.equal(state.roleReadiness.find((item) => item.roleId === role.id)?.enabled, true)
        assert.equal(state.runs.length, 0)
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
