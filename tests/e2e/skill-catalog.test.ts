import { setDisplayPreferences } from './navigation-helpers'
import { stubSkillSearch } from './skill-directory-fixture'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Page } from 'playwright'
import type { SkillSource } from '@linepin/agent-team-kernel/protocol'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  waitForSnapshot,
  quit,
} from './workflow-helpers'

/** 两个同名来源；界面从公开目录登记来源，这里经同一命名接口直接准备。 */
const saveSource = (page: Page) =>
  page.evaluate(
    async (input) =>
      window.weftpilot!.workflow.saveSkillSource({ key: crypto.randomUUID(), input }),
    {
      expectedVersion: 0,
      name: '同名来源',
      repository: 'https://github.com/CerrorJ/linepin',
      commit: 'a'.repeat(40),
    },
  )

test(
  '实时技能目录与本机盘点、同名来源可区分筛选，中英文深色 700px',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const codexHome = join(fixture.directory, 'synthetic codex home')
    const claudeHome = join(fixture.directory, 'synthetic claude home')
    const manifest =
      '---\nname: synthetic-local-skill\ndescription: Synthetic local skill description.\nversion: "2.4.0"\n---\nPrivate instruction body.'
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
      await stubSkillSearch(application, {
        '': {
          skills: [{ repository: 'https://github.com/example/hot', name: 'hot', installs: 9 }],
          omitted: 0,
        },
      })
      await page.locator('.primary-navigation [data-page="skills"]').click()
      await page.getByRole('button', { name: '本机技能', pressed: true }).waitFor()
      const listed = page.locator('[data-skill-repository]')
      assert.equal(await listed.count(), 0)
      await page.getByRole('button', { name: '添加技能', exact: true }).click()
      await page.getByRole('heading', { name: 'example/hot', exact: true }).waitFor()
      // 应用不自带目录：没有下载过技能时，只有实时内容。
      assert.equal(await listed.count(), 1)
      assert.equal(await page.locator('[data-catalog-id]').count(), 0)
      const sourceFilter = page.getByRole('combobox', { name: '筛选技能源', exact: true })
      assert.equal(await sourceFilter.count(), 0)
      const untouched = await snapshot(page)
      assert.deepEqual(untouched.skillSources, [])
      assert.deepEqual(untouched.skillImports, [])
      await mkdir('.tmp/evidence', { recursive: true })
      await page.getByRole('button', { name: '本机技能', exact: true }).click()
      await page.getByText('synthetic-local-skill', { exact: true }).waitFor()
      await page.getByText('Codex · Claude Code', { exact: true }).waitFor()
      await page.getByText('声明版本 · 2.4.0', { exact: true }).waitFor()
      const refresh = page.getByRole('button', { name: '重新扫描', exact: true })
      assert.equal(await refresh.locator('svg').count(), 1)
      assert.equal(await refresh.innerText(), '')
      await page.getByText('Synthetic local skill description.', { exact: true }).waitFor()
      assert.equal(await page.getByText('Private instruction body.', { exact: true }).count(), 0)
      assert.equal(await listed.count(), 0)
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
      assert.equal(await page.getByRole('button', { name: /添加来源/ }).count(), 0)
      await saveSource(page)
      await saveSource(page)
      const state = await waitForSnapshot({
        page,
        timeout: 10000,
        predicate: (value) => value.skillSources.length === 2,
      })
      const [source, duplicate] = state.skillSources as [SkillSource, SkillSource]
      await sourceFilter.locator(`option[value="${duplicate.id}"]`).waitFor({ state: 'attached' })
      assert.equal(state.skillImports.length, 0)
      assert.equal(state.skills.length, 0)
      assert.equal(state.runs.length, 0)
      assert.notEqual(
        await sourceFilter.locator(`option[value="${source.id}"]`).textContent(),
        await sourceFilter.locator(`option[value="${duplicate.id}"]`).textContent(),
      )
      await sourceFilter.selectOption(duplicate.id)
      assert.equal(await sourceFilter.inputValue(), duplicate.id)
      await page.getByText('没有找到匹配的技能', { exact: true }).waitFor()
      assert.equal(await listed.count(), 0)
      await page.screenshot({ path: '.tmp/evidence/skill-catalog-zh-light.png' })
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await application
        .browserWindow(page)
        .then((window) => window.evaluate((native) => native.setSize(700, 820)))
      await page
        .getByRole('combobox', { name: 'Filter skill source', exact: true })
        .selectOption('')
      await page.getByRole('heading', { name: 'Popular skills · skills.sh', exact: true }).waitFor()
      const englishSearch = page.getByRole('searchbox', { name: 'Search skills', exact: true })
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
