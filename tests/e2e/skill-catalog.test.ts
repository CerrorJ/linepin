import { setDisplayPreferences } from './navigation-helpers'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Page } from 'playwright'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  waitForSnapshot,
  quit,
} from './workflow-helpers'

const openSources = async (page: Page) => {
  await page.getByRole('button', { name: '添加来源 / 预览技能', exact: true }).click()
  return page.getByRole('dialog', { name: '管理技能源', exact: true })
}

test(
  '真实技能市场与本机盘点、筛选及来源版本 CAS，弹窗焦点及中英文深色 700px',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const codexHome = join(fixture.directory, 'synthetic codex home')
    const claudeHome = join(fixture.directory, 'synthetic claude home')
    const manifest =
      '---\nname: synthetic-local-skill\ndescription: Synthetic local skill description.\n---\nPrivate instruction body.'
    for (const home of [codexHome, claudeHome]) {
      const skill = join(home, 'skills', 'synthetic-local-skill')
      await mkdir(skill, { recursive: true })
      await writeFile(join(skill, 'SKILL.md'), manifest)
    }
    const application = await launch(fixture.data, {
      CODEX_HOME: codexHome,
      CLAUDE_CONFIG_DIR: claudeHome,
    })
    try {
      const page = await configure(application, fixture.repository)
      await page.locator('.primary-navigation [data-page="skills"]').click()
      await page.getByRole('button', { name: '本机技能', pressed: true }).waitFor()
      assert.equal(await page.locator('[data-market-preset]').count(), 0)
      await page.getByRole('button', { name: /^(添加技能|Add skills)$/, exact: true }).click()
      await page.getByRole('heading', { name: 'OpenAI Docs', exact: true }).waitFor()
      await page.getByRole('heading', { name: 'Skill Creator', exact: true }).waitFor()
      assert.equal(await page.locator('[data-catalog-id]').count(), 0)
      const market = page.getByRole('combobox', { name: '筛选技能源', exact: true })
      assert.equal(await market.locator('optgroup').first().locator('option').count(), 5)
      assert.equal(await page.locator('[data-market-preset]').count(), 82)
      assert.equal(await page.locator('[data-market-preset] .skill-card-description').count(), 82)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-market-public-sources.png' })
      await market.selectOption({ label: 'OpenAI Plugins' })
      assert.equal(await page.locator('[data-market-preset]').count(), 12)
      await page.getByRole('heading', { name: 'Build a ChatGPT App', exact: true }).waitFor()
      const supabase = page.locator('[data-market-preset="plugins/supabase/skills/supabase"]')
      await supabase.getByRole('button', { name: '查看详情', exact: true }).click()
      const marketDetail = page.getByRole('dialog', { name: '市场技能详情', exact: true })
      await marketDetail
        .getByText('使用 Supabase 数据库、身份认证、存储及边缘函数。', { exact: true })
        .waitFor()
      await marketDetail.getByText('MIT', { exact: true }).waitFor()
      const beforeDownload = await snapshot(page)
      assert.deepEqual(beforeDownload.skillSources, [])
      assert.deepEqual(beforeDownload.skillImports, [])
      await page.screenshot({ path: '.tmp/evidence/skill-market-detail.png' })
      await page.keyboard.press('Escape')
      await marketDetail.waitFor({ state: 'detached' })
      await market.selectOption({ label: 'Superpowers' })
      assert.equal(await page.locator('[data-market-preset]').count(), 13)
      await page.getByRole('heading', { name: 'Systematic Debugging', exact: true }).waitFor()
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill('Systematic')
      assert.equal(await page.locator('[data-market-preset]').count(), 1)
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill('')
      await market.selectOption({ label: 'Anthropic' })
      assert.equal(await page.locator('[data-market-preset]').count(), 17)
      await page.getByRole('heading', { name: 'PowerPoint Presentations', exact: true }).waitFor()
      assert.equal(await page.getByRole('heading', { name: 'OpenAI Docs', exact: true }).count(), 0)
      await page.getByRole('button', { name: '本机技能', exact: true }).click()
      await page.getByText('synthetic-local-skill', { exact: true }).waitFor()
      await page.getByText('Codex · Claude Code', { exact: true }).waitFor()
      const refresh = page.getByRole('button', { name: '重新扫描', exact: true })
      assert.equal(await refresh.locator('svg').count(), 1)
      assert.equal(await refresh.innerText(), '')
      await page.getByText('Synthetic local skill description.', { exact: true }).waitFor()
      assert.equal(await page.getByText('Private instruction body.', { exact: true }).count(), 0)
      assert.equal(await page.locator('[data-market-preset]').count(), 0)
      assert.equal((await snapshot(page)).skillSources.length, 0)
      await page.screenshot({ path: '.tmp/evidence/local-skills-refresh.png' })
      await writeFile(
        join(claudeHome, 'skills', 'synthetic-local-skill', 'SKILL.md'),
        manifest + '\nNew instruction.',
      )
      await refresh.click()
      await page.getByText('synthetic-local-skill', { exact: true }).nth(1).waitFor()
      assert.equal(await page.getByText('Codex · Claude Code', { exact: true }).count(), 0)
      await page.getByRole('button', { name: '添加技能', exact: true }).click()
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill('NO_SUCH_SKILL')
      await page.getByText('没有找到匹配的技能', { exact: true }).waitFor()
      await page.getByRole('searchbox', { name: '搜索技能', exact: true }).fill('')
      const dialog = await openSources(page)
      await dialog.getByLabel('来源名称', { exact: true }).fill('固定来源 Original')
      await dialog
        .getByLabel('公共仓库地址', { exact: true })
        .fill('https://github.com/CerrorJ/linepin')
      await dialog.getByLabel('固定提交（40位 SHA）', { exact: true }).fill('a'.repeat(40))
      await dialog.getByRole('button', { name: '添加来源', exact: true }).click()
      let state = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (value) => value.skillSources.length === 1,
      })
      const source = state.skillSources[0]!
      await dialog.getByRole('combobox', { name: '编辑来源', exact: true }).selectOption(source.id)
      await dialog.getByLabel('来源名称', { exact: true }).fill('我未保存的来源草稿')
      // 另一客户端追加版本；本窗口仍须保留自己的输入和v1 CAS基准。
      await page.evaluate(
        async (input) =>
          window.weftpilot!.workflow.saveSkillSource({
            key: crypto.randomUUID(),
            input: { ...input, expectedVersion: 1, name: '外部来源v2' },
          }),
        { id: source.id, repository: source.repository, commit: source.commit },
      )
      await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (value) => value.skillSources.length === 2,
      })
      await dialog
        .getByRole('option', { name: '外部来源v2 · v2', exact: true })
        .waitFor({ state: 'attached' })
      assert.equal(
        await dialog.getByLabel('来源名称', { exact: true }).inputValue(),
        '我未保存的来源草稿',
      )
      await dialog.getByRole('button', { name: '保存来源新版本', exact: true }).click()
      await dialog.getByRole('alert').filter({ hasText: 'VERSION_CONFLICT' }).waitFor()
      await dialog.getByRole('button', { name: '读取当前来源版本', exact: true }).click()
      assert.equal(await dialog.getByLabel('来源名称', { exact: true }).inputValue(), '外部来源v2')
      await dialog.getByRole('combobox', { name: '编辑来源', exact: true }).selectOption('')
      await dialog.getByLabel('来源名称', { exact: true }).fill('外部来源v2')
      await dialog.getByLabel('公共仓库地址', { exact: true }).fill(source.repository)
      await dialog.getByLabel('固定提交（40位 SHA）', { exact: true }).fill(source.commit)
      await dialog.getByRole('button', { name: '添加来源', exact: true }).click()
      state = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (value) => value.skillSources.length === 3,
      })
      const duplicate = state.skillSources.find((value) => value.id !== source.id)!
      const editor = dialog.getByRole('combobox', { name: '编辑来源', exact: true })
      await editor.locator(`option[value="${duplicate.id}"]`).waitFor({ state: 'attached' })
      const firstLabel = await editor.locator(`option[value="${source.id}"]`).textContent()
      const secondLabel = await editor.locator(`option[value="${duplicate.id}"]`).textContent()
      assert.notEqual(firstLabel, secondLabel)
      assert.match(firstLabel!, new RegExp(source.id.slice(0, 8)))
      assert.match(secondLabel!, new RegExp(duplicate.id.slice(0, 8)))
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached' })
      assert.equal(
        await page
          .getByRole('button', { name: '添加来源 / 预览技能', exact: true })
          .evaluate((element) => element === document.activeElement),
        true,
      )
      state = await snapshot(page)
      assert.equal(state.skillImports.length, 0)
      assert.equal(state.skills.length, 0)
      assert.equal(state.runs.length, 0)
      assert.equal(state.skillSources[0]!.name, source.name)
      const filter = page.getByRole('combobox', { name: '筛选技能源', exact: true })
      assert.notEqual(
        await filter.locator(`option[value="${source.id}"]`).textContent(),
        await filter.locator(`option[value="${duplicate.id}"]`).textContent(),
      )
      await filter.selectOption(duplicate.id)
      assert.equal(await filter.inputValue(), duplicate.id)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-catalog-zh-light.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await application
        .browserWindow(page)
        .then((window) => window.evaluate((native) => native.setSize(700, 820)))
      await page
        .getByRole('combobox', { name: 'Filter skill source', exact: true })
        .selectOption({ label: 'OpenAI Plugins' })
      const englishSearch = page.getByRole('searchbox', { name: 'Search skills', exact: true })
      await englishSearch.fill('connection settings')
      const postgres = page.locator(
        '[data-market-preset="plugins/supabase/skills/supabase-postgres-best-practices"]',
      )
      await postgres.getByRole('button', { name: 'View details', exact: true }).click()
      const englishDetail = page.getByRole('dialog', {
        name: 'Marketplace skill details',
        exact: true,
      })
      await englishDetail.getByText(/Review and tune Postgres queries/).waitFor()
      await page.keyboard.press('Escape')
      await englishDetail.waitFor({ state: 'detached' })
      await englishSearch.fill(randomUUID())
      await page.getByText('No matching skills', { exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/skill-catalog-en-dark-700.png' })
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      )
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

for (const [provider, title, name] of [
  ['OpenAI', 'OpenAI Docs', 'openai-docs'],
  ['OpenAI Plugins', 'Supabase', 'supabase'],
  ['Anthropic', 'Skill Creator', 'skill-creator'],
] as const)
  test(
    `预置 ${provider} 来源可直接下载真实固定版本，预览后才安装`,
    { timeout: 90000, skip: process.env.WEFTPILOT_REAL_SKILLS !== '1' },
    async () => {
      const fixture = await createFixture()
      const application = await launch(fixture.data)
      try {
        const page = await configure(application, fixture.repository)
        await page.locator('.primary-navigation [data-page="skills"]').click()
        await page.getByRole('button', { name: '本机技能', pressed: true }).waitFor()
        assert.equal(await page.locator('[data-market-preset]').count(), 0)
        await page.getByRole('button', { name: /^(添加技能|Add skills)$/, exact: true }).click()
        const card = page.locator('[data-market-preset]').filter({
          has: page.getByRole('heading', { name: title, exact: true }),
        })
        await card.getByRole('button', { name: '查看详情', exact: true }).click()
        await page
          .getByRole('dialog', { name: '市场技能详情', exact: true })
          .getByRole('button', { name: '下载预览', exact: true })
          .click()
        const preview = await waitForSnapshot({
          page,
          timeout: 60000,
          predicate: (current) =>
            current.skillImports.some(
              (item) => item.state === 'preview_ready' || item.state === 'failed',
            ),
        })
        const item = preview.skillImports[0]!
        assert.equal(item.state, 'preview_ready', item.failureCode ?? '下载未完成')
        assert.equal(item.package?.name, name)
        assert.match(
          item.package?.licenseText ?? '',
          name === 'supabase' ? /MIT License|Permission is hereby granted/i : /Apache License/,
        )
        assert.equal(preview.skills.length, 0)
        const record = page.locator(`[data-import-id="${item.id}"]`)
        await record.getByRole('checkbox').check()
        await record.getByRole('button', { name: '确认安装此版本', exact: true }).click()
        await waitForSnapshot({
          page,
          timeout: 10000,
          predicate: (current) =>
            current.skills.some((entry) => entry.id === item.id && entry.available),
        })
        await page.keyboard.press('Escape')
        await page.getByRole('button', { name: '本机技能', exact: true }).click()
        await page.locator(`[data-catalog-id="${item.id}"]`).waitFor()
        await quit(application)
      } finally {
        await application.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
