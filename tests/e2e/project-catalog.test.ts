import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile, readFile, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { createFixture, launch, configure, snapshot, quit } from './workflow-helpers'
import { setDisplayPreferences, navigate } from './navigation-helpers'

test(
  '真实项目卡片：错误保留/确切创建回执/键盘返回，项目内任务绑定确切项目',
  { timeout: 60000 },
  async () => {
    const first = await createFixture()
    const second = await createFixture()
    const application = await launch(first.data)
    try {
      const page = await configure(application, first.repository)
      await navigate(page, '项目管理')
      await application.evaluate(({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
      }, second.repository)
      await page.getByRole('button', { name: '新建项目', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: '新建项目', exact: true })
      const name = 'Project-'.repeat(24)
      assert.equal(
        await dialog.getByRole('button', { name: '创建项目', exact: true }).isDisabled(),
        true,
      )
      await dialog.getByRole('button', { name: '选择文件夹', exact: true }).click()
      await dialog.getByText(second.repository, { exact: true }).waitFor()
      assert.equal((await snapshot(page)).projects.length, 1)
      await dialog.getByLabel('项目名称', { exact: true }).fill(name)
      await dialog.getByText('可选设置', { exact: true }).click()
      await dialog.getByLabel('默认分支', { exact: true }).fill('missing-default')
      await dialog.getByRole('button', { name: '创建项目', exact: true }).click()
      await dialog.getByRole('alert').filter({ hasText: 'GIT_BRANCH_INVALID' }).waitFor()
      assert.equal(await dialog.getByLabel('项目名称', { exact: true }).inputValue(), name)
      assert.equal((await snapshot(page)).projects.length, 1)
      await dialog.getByLabel('默认分支', { exact: true }).fill('main')
      await dialog.getByRole('button', { name: '创建项目', exact: true }).click()
      await dialog.waitFor({ state: 'detached' })
      const state = await snapshot(page)
      const created = state.projects.find((project) => project.name === name)!
      assert.ok(created)
      assert.equal(created.repositoryPath, second.repository)
      const card = page.locator(`[data-project-id="${created.id}"] button`)
      const row = page.locator(`[data-sidebar-project-id="${created.id}"]`)
      await row.getByRole('button', { name, exact: true }).waitFor()
      assert.equal(
        await page.locator('.sidebar-project').first().getAttribute('data-sidebar-project-id'),
        created.id,
      )
      await mkdir('.tmp/evidence', { recursive: true })
      await page.getByRole('main').getByRole('heading', { name, exact: true }).waitFor()
      assert.equal(
        await page.locator('body').evaluate((body) => body.scrollWidth <= innerWidth),
        true,
      )
      await page.screenshot({ path: '.tmp/evidence/project-detail-long-wide-zh-light.png' })
      await page
        .getByRole('group', { name: '项目视图' })
        .getByRole('button', { name: '概览' })
        .click()
      await page.getByText('工作区干净', { exact: true }).waitFor()
      assert.ok((await page.locator('.project-facts').innerText()).includes(second.repository))
      await page.getByRole('button', { name: '返回项目列表', exact: true }).click()
      await page.waitForFunction(
        (id) =>
          document.activeElement?.closest('[data-project-id]')?.getAttribute('data-project-id') ===
          id,
        created.id,
      )
      await card.click()
      await page.getByText('工作区干净', { exact: true }).waitFor()
      await row.getByRole('button', { name: `新建项目任务 · ${name}`, exact: true }).click()
      const task = page.getByRole('region', { name: '发起任务', exact: true })
      assert.equal(await task.getByLabel('所属项目', { exact: true }).isDisabled(), true)
      await task.getByText('名称与需求（可选）', { exact: true }).click()
      assert.equal(await task.getByLabel('所属项目', { exact: true }).inputValue(), created.id)
      await task.getByLabel('任务名称', { exact: true }).fill('project-two-task')
      await task.getByLabel('任务目标', { exact: true }).fill('不执行模型，仅检查绑定。')
      await task.getByLabel('验收条件', { exact: true }).fill('项目ID与创建来源一致。')
      await task.getByRole('button', { name: '创建待执行任务', exact: true }).click()
      await page.getByRole('heading', { name: 'project-two-task', exact: true }).waitFor()
      const after = await snapshot(page)
      assert.equal(after.tasks[0]?.projectId, created.id)
      assert.equal(after.runs.length, 0)
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await first.cleanup()
      await second.cleanup()
    }
  },
)

test(
  '真实项目详情：脏仓库/分离HEAD/检查失败与重启，英文深色不翻译用户项目名',
  { timeout: 60000 },
  async () => {
    const fixture = await createFixture()
    const gitDirectory = join(fixture.repository, '.git')
    const savedGit = join(fixture.repository, '.git-owned-fixture-saved')
    let application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository, { projectName: '设置' })
      await navigate(page, '项目管理')
      await page.locator('.project-card-main').click()
      await page.getByText('工作区干净', { exact: true }).waitFor()
      const file = join(fixture.repository, 'existing-user-change.txt')
      await writeFile(file, 'retain existing bytes')
      execFileSync('git', ['checkout', '--detach'], { cwd: fixture.repository, stdio: 'ignore' })
      await page.getByRole('button', { name: '重新检查仓库', exact: true }).click()
      await page.getByText('有未提交改动', { exact: true }).waitFor()
      await page.getByText('分离 HEAD', { exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/project-detail-wide-zh-light.png' })
      await rename(gitDirectory, savedGit)
      await page.getByRole('button', { name: '重新检查仓库', exact: true }).click()
      await page.getByRole('alert').filter({ hasText: 'GIT_ROOT_REQUIRED' }).waitFor()
      await page.getByText('尚未确认仓库状态', { exact: true }).waitFor()
      assert.equal(await page.getByText('工作区干净', { exact: true }).count(), 0)
      await rename(savedGit, gitDirectory)
      await page.getByRole('button', { name: '重新检查仓库', exact: true }).click()
      await page.getByText('有未提交改动', { exact: true }).waitFor()
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.setViewportSize({ width: 700, height: 860 })
      await page.getByText('Uncommitted changes', { exact: true }).waitFor()
      await page.getByText('Detached HEAD', { exact: true }).waitFor()
      await page.getByRole('heading', { name: '设置', exact: true }).waitFor()
      assert.equal(
        await page.locator('body').evaluate((body) => body.scrollWidth <= innerWidth),
        true,
      )
      await page.screenshot({ path: '.tmp/evidence/project-detail-narrow-en-dark.png' })
      await page.getByRole('button', { name: 'Back to projects', exact: true }).click()
      await page.screenshot({ path: '.tmp/evidence/project-catalog-narrow-en-dark.png' })
      assert.equal(await readFile(file, 'utf8'), 'retain existing bytes')
      await quit(application)
      application = await launch(fixture.data)
      const restored = await application.firstWindow()
      await navigate(restored, 'Projects')
      await restored.locator('.project-card-main').click()
      await restored.getByText('Uncommitted changes', { exact: true }).waitFor()
      await restored.getByText('Detached HEAD', { exact: true }).waitFor()
      assert.equal(await restored.locator('html').getAttribute('data-theme'), 'dark')
      assert.equal((await snapshot(restored)).runs.length, 0)
      await quit(application)
    } finally {
      if (existsSync(savedGit)) await rename(savedGit, gitDirectory)
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)

test('本机克隆仓库先预览，再创建并读取真实 Git 信息', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const folder = join(fixture.directory, 'cloned-repo')
  execFileSync('git', ['branch', 'feature'], { cwd: fixture.repository, stdio: 'ignore' })
  execFileSync('git', ['clone', '--branch', 'feature', fixture.repository, folder], {
    stdio: 'ignore',
  })
  const nested = join(folder, 'nested')
  await mkdir(nested)
  const application = await launch(fixture.data)
  try {
    const page = await application.firstWindow()
    await setDisplayPreferences(page, { theme: 'dark' })
    await navigate(page, '项目管理')
    await page.getByRole('button', { name: '新建项目', exact: true }).click()
    const form = page.getByRole('dialog', { name: '新建项目', exact: true })
    await application.evaluate(({ dialog }) => {
      dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] })
    })
    await form.getByRole('button', { name: '选择文件夹' }).click()
    assert.equal(await form.getByRole('button', { name: '创建项目' }).isDisabled(), true)
    await application.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, nested)
    await form.getByRole('button', { name: '选择文件夹' }).click()
    await form.getByRole('alert').filter({ hasText: '请选择有效 Git 仓库的根目录' }).waitFor()
    await application.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, folder)
    await form.getByRole('button', { name: '选择文件夹' }).click()
    await form.getByText('当前分支 · feature', { exact: true }).waitFor()
    assert.equal(await form.getByLabel('项目名称').inputValue(), 'cloned-repo')
    assert.equal((await snapshot(page)).projects.length, 0)
    await form.getByText('可选设置', { exact: true }).click()
    assert.equal(await form.getByLabel('默认分支').inputValue(), 'origin/main')
    await form.getByText('可选设置', { exact: true }).click()
    await mkdir('.tmp/evidence', { recursive: true })
    await page.screenshot({ path: '.tmp/evidence/linepin-new-project-dark.png' })
    await form.getByRole('button', { name: '创建项目' }).click()
    await page.getByRole('heading', { name: 'cloned-repo', exact: true }).waitFor()
    const state = await snapshot(page)
    const project = state.projects[0]!
    assert.equal(project.defaultBranch, 'origin/main')
    assert.equal(project.repositoryPath, folder)
    await page
      .getByRole('group', { name: '项目视图' })
      .getByRole('button', { name: '概览' })
      .click()
    const facts = page.locator('.project-facts')
    await facts.getByText('工作区干净', { exact: true }).waitFor()
    await facts.getByText('feature', { exact: true }).waitFor()
    assert.match(await facts.innerText(), /[a-f0-9]{40}/)
    assert.ok(project.gitUrl)
    assert.equal(state.runs.length, 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
