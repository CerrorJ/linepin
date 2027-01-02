import { waitModelProfile, openSettingsPage, setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, configure, snapshot, quit } from './workflow-helpers'
import { openRoleEditor, goRoleStep, roleDialog } from './role-helpers'

for (const english of [false, true])
  test(
    `实际CLI检查界面${english ? '英文深色' : '中文'}：分项未验证、切换CLI不自动检查、严格命名IPC拒绝且不创建Run`,
    { timeout: 60000 },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        const before = await snapshot(page)
        if (english) {
          await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
        }
        await openRoleEditor(page, before.roles[0]!.id)
        await goRoleStep(page, 1)
        await roleDialog(page)
          .getByText(english ? 'CLI diagnostics' : 'CLI 诊断', { exact: true })
          .click()
        const panel = roleDialog(page).getByRole('region', {
          name: english ? 'Separate CLI checks' : 'CLI分项检查',
          exact: true,
        })
        assert.equal(
          await panel.getByText(english ? 'Not checked' : '尚未检查', { exact: true }).count(),
          2,
        )
        await roleDialog(page)
          .getByRole('combobox', { name: english ? 'Default CLI' : '默认 CLI', exact: true })
          .selectOption('claude')
        await panel.getByRole('heading', { name: /claude/ }).waitFor()
        assert.equal(
          await panel.getByText(english ? 'Not checked' : '尚未检查', { exact: true }).count(),
          2,
        )
        await roleDialog(page).locator('select[name="cli"]').selectOption('agy')
        await panel.getByRole('heading', { name: /agy/ }).waitFor()
        assert.equal(await panel.getByRole('button').count(), 1)
        await panel
          .getByText(
            english
              ? 'Antigravity requires a writable role. Sign-in is unverified.'
              : 'Antigravity 仅支持可写角色，登录状态未验证。',
          )
          .waitFor()
        const rejected = await page.evaluate(async () => {
          try {
            await Reflect.apply(window.weftpilot!.workflow.checkCli, null, [
              { cli: 'codex', check: 'version', command: 'whoami' },
            ])
            return 'UNEXPECTED_SUCCESS'
          } catch (error) {
            return String(error)
          }
        })
        assert.match(rejected, /INPUT_INVALID/)
        assert.deepEqual(await snapshot(page), before)
        await page.keyboard.press('Escape')
        await openSettingsPage(page, 'runtime')
        await page.locator('.execution-engine[data-cli="codex"]').waitFor()
        assert.equal(
          await page.getByRole('button', { name: /^(刷新额度|Refresh limits)$/ }).count(),
          0,
        )
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )

test('展开CLI诊断后立即切换CLI，诊断保持展开', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    await openRoleEditor(page, (await snapshot(page)).roles[0]!.id)
    await goRoleStep(page, 1)
    // 同一个任务内完成两步，确定性地抢在浏览器异步派发toggle事件之前。
    await roleDialog(page).evaluate((dialog) => {
      const summaries = [...dialog.querySelectorAll('summary')]
      summaries.find((item) => item.textContent === 'CLI 诊断')!.click()
      const select = dialog.querySelector<HTMLSelectElement>('select[name="cli"]')!
      select.value = 'claude'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    const panel = roleDialog(page).getByRole('region', { name: 'CLI分项检查', exact: true })
    await panel.getByRole('heading', { name: /claude/ }).waitFor({ timeout: 5000 })
    await roleDialog(page).getByText('CLI 诊断', { exact: true }).press('Enter')
    await panel.waitFor({ state: 'hidden', timeout: 5000 })
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})

test(
  '真实 Codex/Claude 版本、登录和模型列表，查看设置自动读取且不创建 Run',
  { timeout: 120000, skip: process.env.WEFTPILOT_REAL_CLI_CHECKS !== '1' },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const before = await snapshot(page)
      await openRoleEditor(page, before.roles[0]!.id)
      await goRoleStep(page, 1)
      await roleDialog(page).getByText('CLI 诊断', { exact: true }).click()
      const panel = roleDialog(page).getByRole('region', { name: 'CLI分项检查', exact: true })
      for (const cli of ['codex', 'claude']) {
        await roleDialog(page)
          .getByRole('combobox', { name: '默认 CLI', exact: true })
          .selectOption(cli)
        assert.equal(await panel.getByText('尚未检查', { exact: true }).count(), 2)
        await panel.getByRole('button', { name: '读取版本', exact: true }).click()
        await panel
          .getByRole('status')
          .filter({ hasText: /^\d+\.\d+\.\d+/ })
          .waitFor()
        await panel.getByRole('button', { name: '检查登录状态', exact: true }).click()
        await panel
          .getByRole('status')
          .filter({ hasText: /^已登录$/ })
          .waitFor()
        assert.equal(await panel.locator('time').count(), 2)
        const dialog = roleDialog(page)
        await dialog.getByRole('button', { name: '读取 CLI 模型列表', exact: true }).click()
        await dialog
          .getByRole('combobox', { name: '模型', exact: true })
          .locator('option')
          .nth(2)
          .waitFor({ state: 'attached' })
        assert.equal(
          await dialog.getByRole('combobox', { name: '模型', exact: true }).inputValue(),
          '',
        )
        assert.doesNotMatch(
          await panel.innerText(),
          /Logged in using|apiProvider|configDirectory|partialKey|@/,
        )
        assert.deepEqual(await snapshot(page), before)
      }
      await page.keyboard.press('Escape')
      await openSettingsPage(page, 'models')
      const picker = page.getByRole('combobox', { name: '模型', exact: true })
      const account = page.getByRole('combobox', { name: '兼容 CLI', exact: true })
      const listed = picker.locator('option:not([value=""]):not([value="$custom"])')
      for (const cli of ['codex', 'claude']) {
        await account.selectOption(cli)
        await listed.first().waitFor({ state: 'attached' })
        assert.equal(await picker.inputValue(), '')
      }
      assert.deepEqual(await snapshot(page), before)
      const model = await listed.first().getAttribute('value')
      assert.ok(model)
      await picker.selectOption(model)
      await page.getByRole('textbox', { name: '配置名称', exact: true }).fill('自动读取模型')
      await page.getByRole('button', { name: '创建模型配置', exact: true }).click()
      await waitModelProfile(page, '自动读取模型', 1)
      const after = await snapshot(page)
      assert.equal(after.models.at(-1)?.model, model)
      assert.equal(after.models.at(-1)?.cli, 'claude')
      assert.deepEqual(after.runs, before.runs)
      // 退出可以与自动读取的同类探针重叠，仍必须走原生退出并确认真实进程 exit 0。
      await page.evaluate(() => {
        void window
          .weftpilot!.workflow.checkCli({ cli: 'codex', check: 'models' })
          .catch(() => undefined)
      })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
