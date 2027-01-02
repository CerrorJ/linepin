import { setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdir } from 'node:fs/promises'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  waitForSnapshot,
  quit,
} from './workflow-helpers'
import { importFixtureSkill, openSkillDetail } from './skill-helpers'
import { openRoleEditor, goRoleStep, saveRoleEditor, resumeRoleDraft } from './role-helpers'
import { stubSkillSearch } from './skill-directory-fixture'

test(
  '真实来源技能：预览、许可确认、升级文件变化、角色草稿、卸载与重启',
  {
    timeout: 180000,
    skip: process.env.WEFTPILOT_REAL_SKILLS !== '1',
  },
  async () => {
    const fixture = await createFixture()
    let application = await launch(fixture.data)
    try {
      let page = await configure(application, fixture.repository)
      // 公开目录是模糊搜索，任何关键词都可能有近似结果；这里只验证真实下载，搜索用受控回复。
      await stubSkillSearch(application, {})
      await openRoleEditor(page)
      await page.getByRole('textbox', { name: '角色名称', exact: true }).fill('保留的角色草稿')
      await page
        .getByRole('textbox', { name: '职责', exact: true })
        .fill('从技能中心回来后保留这段职责。')
      await goRoleStep(page, 1)
      await page.getByRole('combobox', { name: '默认 CLI', exact: true }).selectOption('claude')
      await page.getByRole('button', { name: '保存表单草稿', exact: true }).click()
      const first = await importFixtureSkill(page)
      const second = await importFixtureSkill(page, 2)
      assert.notEqual(first.digest, second.digest)
      assert.notEqual(first.id, second.id)
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill('DOES_NOT_EXIST')
      await page.getByRole('heading', { name: '没有找到匹配的技能', exact: true }).waitFor()
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill(first.name)
      assert.equal(await page.locator('[data-catalog-id]').count(), 2)
      await page.getByRole('button', { name: '本机技能', exact: true }).click()
      assert.equal(await page.locator('[data-catalog-id]').count(), 2)
      const detail = await openSkillDetail(page, second.id)
      const changes = page
        .locator(`[data-import-id="${second.id}"] details`)
        .filter({ hasText: '与此前安装版本的文件变化' })
      await changes.waitFor()
      assert.match(await changes.innerText(), /references\/proof.txt/)
      assert.doesNotMatch(await changes.innerText(), /文件内容一致/)
      const imports = (await snapshot(page)).skillImports
      assert.equal(imports.find((item) => item.id === second.id)?.comparisonPackageId, first.id)
      assert.equal(imports.find((item) => item.id === first.id)?.comparisonPackageId, null)
      await detail.getByRole('button', { name: '关闭', exact: true }).click()
      await page.locator('.primary-navigation [data-page="roles"]').click()
      await resumeRoleDraft(page)
      await goRoleStep(page, 0)
      assert.equal(
        await page.getByLabel('角色名称', { exact: true }).inputValue(),
        '保留的角色草稿',
      )
      assert.equal(
        await page.getByLabel('职责', { exact: true }).inputValue(),
        '从技能中心回来后保留这段职责。',
      )
      await goRoleStep(page, 1)
      assert.equal(
        await page.getByRole('combobox', { name: '默认 CLI', exact: true }).inputValue(),
        'claude',
      )
      await goRoleStep(page, 2)
      await page.locator(`input[name="skills"][value="${first.id}@${first.digest}"]`).check()
      await saveRoleEditor(page)
      const saved = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) => state.roles.some((role) => role.name === '保留的角色草稿'),
      })
      const role = saved.roles.find((role) => role.name === '保留的角色草稿')!
      assert.deepEqual(role.skills, [{ id: first.id, digest: first.digest }])
      await page.locator('.primary-navigation [data-page="skills"]').click()
      // 从角色页返回会重建技能页，默认打开本机技能。
      await page.getByRole('button', { name: '本机技能', exact: true }).click()
      const uninstall = await openSkillDetail(page, first.id)
      await page
        .locator(`[data-skill-id="${first.id}"]`)
        .getByRole('button', { name: '卸载此版本', exact: true })
        .click()
      await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (state) =>
          state.skills.find((skill) => skill.id === first.id)?.available === false,
      })
      await page.locator(`[data-catalog-id="${first.id}"]`).waitFor({ state: 'detached' })
      await page.keyboard.press('Escape')
      await uninstall.waitFor({ state: 'detached' })
      await page.waitForFunction(() =>
        document.activeElement?.matches('.skill-catalog-tabs button[aria-pressed="true"]'),
      )
      await page.locator(`[data-catalog-id="${first.id}"]`).waitFor({ state: 'detached' })
      assert.equal(await page.locator(`[data-catalog-id="${second.id}"]`).count(), 1)
      await page.getByRole('button', { name: '添加技能', exact: true }).click()
      await page
        .locator(`[data-catalog-id="${first.id}"]`)
        .getByText('已卸载，历史保留', { exact: true })
        .waitFor()
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-catalog-installed-zh-light.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.getByRole('heading', { name: 'Skills', exact: true }).waitFor()
      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      await page.getByRole('button', { name: 'Skills', exact: true }).click()
      const restored = await snapshot(page)
      assert.equal(restored.skills.find((skill) => skill.id === first.id)?.available, false)
      assert.equal(restored.skills.find((skill) => skill.id === second.id)?.available, true)
      assert.deepEqual(restored.roles.find((item) => item.id === role.id)?.skills, role.skills)
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
      await page.screenshot({ path: '.tmp/evidence/skill-catalog-restored-en-dark.png' })
      await quit(application)
    } catch (error) {
      await mkdir('.tmp/evidence', { recursive: true })
      const page = await application.firstWindow().catch(() => undefined)
      await page
        ?.screenshot({ path: '.tmp/evidence/skill-catalog-source-failure.png' })
        .catch(() => undefined)
      throw error
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
