import assert from 'node:assert/strict'
import { access, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright'
import {
  configure,
  createFixture,
  launch,
  openProjectComposer,
  quit,
  snapshot,
} from './workflow-helpers'
import { navigate, setDisplayPreferences } from './navigation-helpers'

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

    const firstDraft = await openProjectComposer(page, projectA.id)
    await firstDraft.getByLabel('任务目标').fill('项目甲的会话')
    assert.equal((await snapshot(page)).tasks.length, 0)
    await firstDraft.getByRole('button', { name: '发送', exact: true }).click()
    const firstTask = page.getByRole('heading', { name: '项目甲的会话', exact: true })
    await firstTask.waitFor()

    // 项目没有单独的列表页：从项目目录点开项目即开始该项目的新对话。
    await navigate(page, '项目管理')
    await page.locator(`[data-project-id="${projectB.id}"] .project-card-main`).click()
    const composer = page.getByRole('region', { name: '新建对话', exact: true })
    await composer.waitFor()
    assert.equal(await page.getByRole('group', { name: '项目视图' }).count(), 0)
    // 新对话页不再放“取消”按钮：Esc 离开，或直接点侧栏的其他对话。
    await page.keyboard.press('Escape')
    await composer.waitFor({ state: 'detached' })
    await page.locator('.sidebar-project-task').getByText('项目甲的会话', { exact: true }).click()
    await firstTask.waitFor()

    // 从甲的对话直接点击乙的＋。草稿的归属来自触发按钮，不继承正在查看的任务。
    const draft = await openProjectComposer(page, projectB.id)
    const goal = draft.getByLabel('任务目标')
    assert.equal(await goal.inputValue(), '')
    assert.equal(await goal.evaluate((element) => element === document.activeElement), true)
    assert.equal(await draft.getByLabel('所属项目', { exact: true }).count(), 0)
    // 已有对话后不再给示例。
    assert.equal(await draft.locator('.example-prompts').count(), 0)
    await goal.fill('项目乙的会话')
    const other = await openProjectComposer(page, projectA.id)
    assert.equal(await other.getByLabel('任务目标').inputValue(), '')
    await other.getByLabel('任务目标').fill('项目甲未发送')
    await openProjectComposer(page, projectB.id)
    assert.equal(await goal.inputValue(), '项目乙的会话')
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
    // 侧栏按项目 ID 分组：同名项目各自只列自己的对话。
    const titles = (projectId: string) =>
      page.locator(`[data-sidebar-project-id="${projectId}"] .sidebar-project-task`).allInnerTexts()
    assert.deepEqual(await titles(projectA.id), ['项目甲的会话'])
    assert.deepEqual(await titles(projectB.id), ['项目乙的会话'])
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await first.cleanup()
    await second.cleanup()
  }
})

/** 直接改原文件的提示不点开也能看到，完整说明点开才显示；窄窗英文暗色下不溢出。 */
const checkScope = async (form: Locator, page: Page) => {
  await form.getByText('直接修改原文件', { exact: true }).waitFor()
  assert.equal(await form.getByText('退回不会撤销').isVisible(), false)
  await page.screenshot({ path: '.tmp/evidence/composer-plain-zh-light.png', scale: 'css' })
  await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
  await page.setViewportSize({ width: 700, height: 760 })
  await page.getByRole('button', { name: /Edits original files/ }).click()
  const details = page.locator('.scope-popover')
  await details.getByText(/does not undo edits/).waitFor()
  const box = (await details.boundingBox())!
  assert.ok(box.x >= 0 && box.x + box.width <= 700 && box.y + box.height <= 760)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  await page.screenshot({
    path: '.tmp/evidence/composer-plain-en-dark-700.png',
    scale: 'css',
    animations: 'disabled',
  })
}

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
    await checkScope(await openProjectComposer(page, project!.id), page)
    await quit(application)
  } finally {
    await application.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
