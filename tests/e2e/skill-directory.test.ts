import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import type { Page } from 'playwright'
import { stubSkillLocate, stubSkillSearch } from './skill-directory-fixture'
import {
  configure,
  createFixture,
  launch,
  quit,
  snapshot,
  waitForSnapshot,
} from './workflow-helpers'

const openDirectory = async (page: Page) => {
  await page.locator('.primary-navigation [data-page="skills"]').click()
  await page.getByRole('button', { name: '添加技能', exact: true }).click()
  return page.getByRole('searchbox', { name: '搜索技能', exact: true })
}

const repository = 'https://github.com/example/many-skills'
const manySkills = Array.from({ length: 40 }, (_, index) => ({
  repository,
  name: `sample-${index}`,
  installs: 1500,
}))

test(
  '公开目录：默认显示实时热门榜，搜索按仓库归组，失败可重试，弹窗滚动时标题与关闭按钮保持可见',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      await stubSkillSearch(application, {
        sample: {
          skills: [
            ...manySkills,
            { repository: 'https://github.com/example/other', name: 'other', installs: 3 },
          ],
          omitted: 2,
        },
        '': {
          skills: [{ repository: 'https://github.com/example/hot', name: 'hot', installs: 25000 }],
          omitted: 0,
        },
        broken: 'fail',
      })
      await stubSkillLocate(application, 'SKILL_LICENSE_MISSING')
      const search = await openDirectory(page)
      await page.getByRole('heading', { name: '热门技能 · skills.sh', exact: true }).waitFor()
      await page.locator('[data-skill-repository="example/hot"]').waitFor()
      assert.equal(await page.locator('[data-skill-repository], [data-catalog-id]').count(), 1)
      await search.fill('broken')
      await page.getByRole('alert').filter({ hasText: '暂时无法读取公开目录' }).waitFor()
      await page.getByRole('button', { name: '重试', exact: true }).waitFor()
      await search.fill('sample')
      await page.getByRole('heading', { name: '搜索结果 · skills.sh', exact: true }).waitFor()
      const card = page.locator('[data-skill-repository="example/many-skills"]')
      await card.getByText('40 项技能', { exact: true }).waitFor()
      assert.equal(await page.locator('[data-skill-repository]').count(), 2)
      await page.getByText('另有 2 项', { exact: false }).waitFor()
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-directory-results.png' })

      await card.getByRole('button', { name: '选择技能', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '选择技能', exact: true })
      const heading = dialog.locator('.dialog-heading')
      // 打开时有缩放动画，结束后再记录标题位置。
      await dialog.evaluate((element) =>
        Promise.all(element.getAnimations().map((animation) => animation.finished)),
      )
      const before = await heading.boundingBox()
      const last = dialog.getByRole('button', { name: '下载预览 sample-39', exact: true })
      await last.click()
      await dialog.getByRole('alert').filter({ hasText: 'SKILL_LICENSE_MISSING' }).waitFor()
      assert.ok(await dialog.evaluate((element) => element.scrollTop > 200))
      assert.deepEqual(await heading.boundingBox(), before)
      await page.screenshot({ path: '.tmp/evidence/dialog-sticky-heading.png' })
      assert.equal((await snapshot(page)).skillSources.length, 0)
      await dialog.getByRole('button', { name: '关闭', exact: true }).click()
      await dialog.waitFor({ state: 'detached' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '热门榜首次读取显示占位，重启后先显示上次内容，更新失败可重试',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    let application = await launch(fixture.data)
    try {
      let page = await configure(application, fixture.repository)
      await application.evaluate(({ ipcMain }) => {
        ipcMain.removeHandler('workflow:searchSkills')
        ipcMain.handle('workflow:searchSkills', async () => {
          await new Promise((resolve) => setTimeout(resolve, 2500))
          return {
            skills: [{ repository: 'https://github.com/example/hot', name: 'hot', installs: 9 }],
            omitted: 0,
          }
        })
      })
      await openDirectory(page)
      await page.locator('.skill-card-loading').first().waitFor()
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-directory-loading.png' })
      await page.locator('[data-skill-repository="example/hot"]').waitFor()
      assert.equal(await page.locator('.skill-card-loading').count(), 0)
      // 把读取时间改早，模拟隔天再打开。
      await page.evaluate(() => {
        const key = 'weftpilot.popular-skills'
        const stored = JSON.parse(localStorage.getItem(key)!) as { readAt: number }
        localStorage.setItem(key, JSON.stringify({ ...stored, readAt: stored.readAt - 86_400_000 }))
      })
      await quit(application)
      application = await launch(fixture.data)
      page = await application.firstWindow()
      await stubSkillSearch(application, { '': 'fail' })
      await openDirectory(page)
      await page.locator('[data-skill-repository="example/hot"]').waitFor()
      await page.getByRole('alert').filter({ hasText: '更新失败，先显示' }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/skill-directory-stale.png' })
      await stubSkillSearch(application, {
        '': {
          skills: [{ repository: 'https://github.com/example/new', name: 'new', installs: 9 }],
          omitted: 0,
        },
      })
      await page.getByRole('button', { name: '重试', exact: true }).click()
      await page.locator('[data-skill-repository="example/new"]').waitFor()
      assert.equal(await page.getByRole('alert').count(), 0)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test(
  '真实公开目录：搜索、定位到固定提交并下载预览，不自动安装',
  { timeout: 90000, skip: process.env.WEFTPILOT_REAL_SKILLS !== '1' },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const search = await openDirectory(page)
      await page.locator('[data-skill-repository]').first().waitFor({ timeout: 30000 })
      assert.ok((await page.locator('[data-skill-repository]').count()) > 5)
      await mkdir('.tmp/evidence', { recursive: true })
      await page.screenshot({ path: '.tmp/evidence/skill-directory-popular-real.png' })
      await search.fill('pstack')
      const card = page.locator('[data-skill-repository="backnotprop/pstack"]')
      await card.waitFor({ timeout: 30000 })
      await page.screenshot({ path: '.tmp/evidence/skill-directory-real.png' })
      await card.getByRole('button', { name: '选择技能', exact: true }).click()
      await page.getByRole('button', { name: '下载预览 unslop', exact: true }).click()
      const state = await waitForSnapshot({
        page,
        timeout: 60000,
        predicate: (value) =>
          value.skillImports.some((item) => ['preview_ready', 'failed'].includes(item.state)),
      })
      const item = state.skillImports[0]!
      assert.equal(item.state, 'preview_ready', item.failureCode ?? '')
      assert.equal(item.package?.name, 'unslop')
      assert.match(item.source.commit, /^[a-f0-9]{40}$/)
      assert.equal(state.skills.length, 0)
      await page.getByRole('dialog', { name: '技能版本详情', exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/skill-directory-preview.png' })
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
