import assert from 'node:assert/strict'
import { access, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'
import { navigate, openProjectChats, setDisplayPreferences } from './navigation-helpers'

test('项目内新建对话以项目ID归属，同名项目不会串会话', { timeout: 60000 }, async () => {
  const first = await createFixture()
  const second = await createFixture()
  const application = await launch(first.data)
  try {
    const page = await configure(application, first.repository, { projectName: '同名项目' })
    const projectA = (await snapshot(page)).projects[0]!
    await navigate(page, '项目管理')
    await application.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, second.repository)
    await page.getByRole('button', { name: '新建项目', exact: true }).click()
    const projectForm = page.getByRole('dialog', { name: '新建项目', exact: true })
    await projectForm.getByRole('button', { name: '选择文件夹' }).click()
    await projectForm.getByText(second.repository, { exact: true }).waitFor()
    await projectForm.getByLabel('项目名称').fill('同名项目')
    await projectForm.getByRole('button', { name: '创建项目' }).click()
    await projectForm.waitFor({ state: 'detached' })
    const projectB = (await snapshot(page)).projects.find((project) => project.id !== projectA.id)!

    await openProjectChats(page, projectA.id)
    const firstDraft = await openProjectComposer(page, projectA.id)
    await firstDraft.getByLabel('任务目标').fill('项目甲的会话')
    assert.equal((await snapshot(page)).tasks.length, 0)
    await firstDraft.getByRole('button', { name: '发送', exact: true }).click()
    const firstTask = page.getByRole('heading', { name: '项目甲的会话', exact: true })
    await firstTask.waitFor()

    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    await page.getByRole('button', { name: '返回项目列表', exact: true }).click()
    await page.locator(`[data-project-id="${projectB.id}"] .project-card-main`).click()
    assert.equal(
      await page.getByRole('button', { name: '概览', exact: true }).getAttribute('aria-pressed'),
      'true',
    )
    await page.getByRole('button', { name: '返回项目列表', exact: true }).click()
    await page.locator(`[data-project-id="${projectA.id}"] .project-card-main`).click()
    assert.equal(
      await page.getByRole('button', { name: '概览', exact: true }).getAttribute('aria-pressed'),
      'true',
    )
    await page.locator('.sidebar-project-task').getByText('项目甲的会话', { exact: true }).click()
    await firstTask.waitFor()

    // 从甲的对话直接点击乙的＋。草稿的归属来自触发按钮，不继承正在查看的任务。
    const draft = await openProjectComposer(page, projectB.id)
    const goal = draft.getByLabel('任务目标')
    assert.equal(await goal.inputValue(), '')
    assert.equal(await goal.evaluate((element) => element === document.activeElement), true)
    assert.equal(await draft.getByLabel('所属项目', { exact: true }).count(), 0)
    await goal.fill('项目乙的会话')
    await mkdir('.tmp/evidence', { recursive: true })
    await setDisplayPreferences(page, { theme: 'dark' })
    assert.equal(await goal.inputValue(), '项目乙的会话')
    await page.screenshot({ path: '.tmp/evidence/linepin-project-new-chat-dark.png' })
    await draft.getByRole('button', { name: '发送', exact: true }).click()
    await page.getByRole('heading', { name: '项目乙的会话', exact: true }).waitFor()
    const state = await snapshot(page)
    assert.equal(state.tasks.length, 2)
    assert.equal(state.tasks.find((task) => task.title === '项目甲的会话')?.projectId, projectA.id)
    assert.equal(state.tasks.find((task) => task.title === '项目乙的会话')?.projectId, projectB.id)
    assert.equal(state.runs.length, 0)
    const sidebar = page.getByRole('navigation', { name: '主导航' })
    assert.equal(await sidebar.getByRole('button', { name: '任务', exact: true }).count(), 0)
    assert.equal(await sidebar.getByRole('button', { name: '发起任务', exact: true }).count(), 0)
    await page.getByRole('button', { name: '关闭详情', exact: true }).click()
    const table = page.locator('.task-table')
    assert.equal(await table.getByText('项目乙的会话', { exact: true }).count(), 1)
    assert.equal(await table.getByText('项目甲的会话', { exact: true }).count(), 0)
    await openProjectChats(page, projectA.id)
    assert.equal(await table.getByText('项目甲的会话', { exact: true }).count(), 1)
    assert.equal(await table.getByText('项目乙的会话', { exact: true }).count(), 0)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await first.cleanup()
    await second.cleanup()
  }
})

test('普通本机文件夹可在真实项目弹窗中创建，且不初始化 Git', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const folder = join(fixture.repository, 'plain-folder')
  await mkdir(folder)
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    await navigate(page, '项目管理')
    await application.evaluate(({ dialog }, path) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
    }, folder)
    await page.getByRole('button', { name: '新建项目', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: '新建项目', exact: true })
    await dialog.getByRole('button', { name: '选择文件夹', exact: true }).click()
    await dialog.getByText('普通文件夹', { exact: true }).waitFor()
    await dialog.getByLabel('项目名称').fill('无 Git 工作台')
    await dialog.getByRole('button', { name: '创建项目', exact: true }).click()
    await dialog.waitFor({ state: 'detached' })
    const project = (await snapshot(page)).projects.find((item) => item.name === '无 Git 工作台')
    assert.equal(project?.gitAtRegistration, false)
    assert.equal(project?.repositoryPath, folder)
    await assert.rejects(access(join(folder, '.git')), { code: 'ENOENT' })
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
