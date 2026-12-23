import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { test } from 'node:test'
import type { Locator, Page } from 'playwright'
import {
  createFixture,
  launch,
  configure,
  snapshot,
  quit,
  openProjectComposer,
  waitForSnapshot,
} from './workflow-helpers'
import { setDisplayPreferences, navigate, openProjectSettings } from './navigation-helpers'
import { waitTeamCard } from './team-helpers'

test(
  '项目设置：真实创建、严格团队ID、CAS草稿、明确清空及重启；中英文与明暗主题',
  { timeout: 60000 },
  async () => {
    const first = await createFixture()
    const second = await createFixture()
    let application = await launch(first.data)
    try {
      let page = await configure(application, first.repository)
      const team = await seedTeam(page)
      await navigate(page, '项目管理')
      await application.evaluate(({ dialog }, path) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
      }, second.repository)
      await page.getByRole('button', { name: '新建项目', exact: true }).click()
      const create = page.getByRole('dialog', { name: '新建项目', exact: true })
      await create.getByLabel('项目名称', { exact: true }).fill('项目上下文')
      await create.getByText('可选设置', { exact: true }).click()
      // 项目目标并入项目说明：新建项目只有一格说明。
      assert.equal(await create.getByLabel('项目目标', { exact: true }).count(), 0)
      await create.getByLabel('项目说明', { exact: true }).fill('职责\n这里是用户原文')
      await create.getByLabel('默认团队', { exact: true }).selectOption(team.id)
      await create.getByRole('button', { name: '选择文件夹', exact: true }).click()
      await create.getByText(second.repository, { exact: true }).waitFor()
      await create.getByRole('button', { name: '创建项目', exact: true }).click()
      await create.waitFor({ state: 'detached' })
      const project = (await snapshot(page)).projects.find((item) => item.name === '项目上下文')!
      assert.equal(project.goal ?? '', '')
      assert.equal(project.description, '职责\n这里是用户原文')
      assert.equal(project.defaultTeamId, team.id)
      // 创建后直接进入该项目的新对话；项目设置从侧栏“⋯”菜单打开。
      await page.getByRole('heading', { name: '项目上下文', exact: true }).waitFor()
      const editor = await openProjectSettings(page, project.id)
      const select = editor.getByLabel('默认团队', { exact: true })
      for (const value of ['   ', ` ${team.id} `, crypto.randomUUID()]) {
        const before = await snapshot(page)
        await select.evaluate((element, value) => {
          const target = element as HTMLSelectElement
          target.add(new Option('非法或不存在的团队', value))
          target.value = value
        }, value)
        await editor.getByRole('button', { name: '保存项目设置', exact: true }).click()
        await editor.getByRole('alert').waitFor()
        assert.equal(await select.inputValue(), value)
        assert.deepEqual(await snapshot(page), before)
        await select.selectOption(team.id)
      }
      const notes = editor.getByLabel('项目说明', { exact: true })
      await notes.fill('未提交草稿')
      await page.evaluate(
        async (project) =>
          window.weftpilot!.workflow.configureProject({
            key: crypto.randomUUID(),
            input: {
              projectId: project.id,
              expectedVersion: project.version,
              name: project.name,
              goal: '',
              description: '外部新说明',
              defaultTeamId: project.defaultTeamId ?? null,
            },
          }),
        project,
      )
      await waitForSnapshot({
        page,
        timeout: 5000,
        predicate: (state) =>
          state.projects.find((item) => item.id === project.id)?.description === '外部新说明',
      })
      assert.equal(await notes.inputValue(), '未提交草稿')
      await editor.getByRole('button', { name: '保存项目设置', exact: true }).click()
      await editor.getByRole('alert').filter({ hasText: '数据已变化' }).waitFor()
      assert.equal(await notes.inputValue(), '未提交草稿')
      await page.keyboard.press('Escape')
      await editor.waitFor({ state: 'detached' })
      await openWhenFresh(
        page,
        () => openProjectSettings(page, project.id),
        async () => (await notes.inputValue()) === '外部新说明',
      )
      await notes.fill('最终项目说明')
      await editor.getByRole('button', { name: '保存项目设置', exact: true }).click()
      await editor.waitFor({ state: 'detached' })
      await mkdir('.tmp/evidence', { recursive: true })
      await page.setViewportSize({ width: 1440, height: 1000 })
      const facts = await openProjectSettings(page, project.id)
      await facts.locator('.project-repository').getByText('工作区干净', { exact: true }).waitFor()
      await page.screenshot({ path: '.tmp/evidence/project-settings-zh-light.png' })
      await page.keyboard.press('Escape')
      await facts.waitFor({ state: 'detached' })
      const saved = (await snapshot(page)).projects.find((item) => item.id === project.id)!
      assert.equal(saved.version, 3)
      assert.equal(saved.repositoryPath, second.repository)
      await setDisplayPreferences(page, { language: 'en', theme: 'dark' })
      await page.setViewportSize({ width: 700, height: 860 })
      const english = await openProjectSettings(page, project.id)
      assert.equal(
        await english.getByLabel('Project notes', { exact: true }).inputValue(),
        '最终项目说明',
      )
      assert.equal(
        await page.locator('body').evaluate((body) => body.scrollWidth <= innerWidth),
        true,
      )
      await page.screenshot({ path: '.tmp/evidence/project-settings-en-dark-700.png' })
      await english.getByLabel('Project notes', { exact: true }).fill('')
      await english.getByLabel('Default team', { exact: true }).selectOption('')
      await english.getByRole('button', { name: 'Save project settings', exact: true }).click()
      await english.waitFor({ state: 'detached' })
      const cleared = (await snapshot(page)).projects.find((item) => item.id === project.id)!
      assert.equal(cleared.goal, '')
      assert.equal(cleared.description, '')
      assert.equal(cleared.defaultTeamId, null)
      assert.equal((await snapshot(page)).runs.length, 0)
      assert.equal((await snapshot(page)).tasks.length, 0)
      await quit(application)
      application = await launch(first.data)
      page = await application.firstWindow()
      assert.deepEqual(
        (await snapshot(page)).projects.find((item) => item.id === project.id),
        cleared,
      )
    } finally {
      await quit(application)
      await first.cleanup()
      await second.cleanup()
    }
  },
)

test('团队对话：后台更新不清草稿，发送时固定当时的团队版本和项目', { timeout: 60000 }, async () => {
  const fixture = await createFixture()
  const application = await launch(fixture.data)
  try {
    const page = await configure(application, fixture.repository)
    const team = await seedTeam(page)
    const project = (await snapshot(page)).projects[0]!
    await page.evaluate(
      async ({ project, team }) =>
        window.weftpilot!.workflow.configureProject({
          key: crypto.randomUUID(),
          input: {
            projectId: project.id,
            expectedVersion: project.version,
            name: project.name,
            goal: '默认团队目标',
            description: '',
            defaultTeamId: team.id,
          },
        }),
      { project, team },
    )
    const composer = await openProjectComposer(page, project.id)
    const executor = composer.getByRole('combobox', { name: '角色或团队', exact: true })
    const goal = composer.getByLabel('任务目标', { exact: true })
    await executor.selectOption('team:' + team.id)
    await goal.fill('跟随最新团队')
    await page.evaluate(
      async (team) =>
        window.weftpilot!.workflow.saveTeam({
          key: crypto.randomUUID(),
          input: {
            id: team.id,
            expectedVersion: 1,
            name: '新团队版本',
            coordinatorRoleId: team.coordinatorRoleId,
            roleIds: team.roleIds,
          },
        }),
      team,
    )
    await executor
      .getByRole('option', { name: '新团队版本', exact: true })
      .waitFor({ state: 'attached' })
    // 团队改版只更新名称，已选团队和正在写的内容保留。
    assert.equal(await executor.inputValue(), 'team:' + team.id)
    assert.equal(await goal.inputValue(), '跟随最新团队')
    await setProjectTeam(page, null)
    await waitForSnapshot({
      page,
      timeout: 5000,
      predicate: (state) => state.projects[0]?.defaultTeamId === null,
    })
    assert.equal(await goal.inputValue(), '跟随最新团队')
    // 项目刚在别处改过；界面下一次刷新（1.5 秒）后才按新版本提交，否则内核会拒绝旧版本。
    await page.waitForTimeout(2000)
    await composer.getByRole('button', { name: '发送', exact: true }).click()
    await page.getByRole('heading', { name: '跟随最新团队', exact: true }).waitFor()
    const result = await snapshot(page)
    const parent = result.tasks[0]!
    assert.equal(parent.projectId, project.id)
    assert.equal(parent.teamSnapshot?.version, 2)
    assert.equal(result.tasks.length, 1, '成员由负责人派活，发送时不预建子任务')
    assert.equal(result.runs.length, 0)
  } finally {
    await quit(application)
    await fixture.cleanup()
  }
})

const seedTeam = async (page: Page) => {
  const role = (await snapshot(page)).roles[0]!
  await page.evaluate(
    async (roleId) =>
      window.weftpilot!.workflow.saveTeam({
        key: crypto.randomUUID(),
        input: {
          expectedVersion: 0,
          name: '项目开发团队',
          coordinatorRoleId: roleId,
          roleIds: [roleId],
        },
      }),
    role.id,
  )
  await navigate(page, '团队管理')
  await waitTeamCard(page, '项目开发团队', 1)
  return (await snapshot(page)).teams.at(-1)!
}

const setProjectTeam = async (page: Page, defaultTeamId: string | null) => {
  const project = (await snapshot(page)).projects[0]!
  await page.evaluate(
    async ({ project, defaultTeamId }) =>
      window.weftpilot!.workflow.configureProject({
        key: crypto.randomUUID(),
        input: {
          projectId: project.id,
          expectedVersion: project.version,
          name: project.name,
          goal: project.goal ?? '',
          description: project.description ?? '',
          defaultTeamId,
        },
      }),
    { project, defaultTeamId },
  )
}

/**
 * 测试经接口直接改数据，界面按轮询（约 1.5 秒）读取；对话框打开时固定当时的版本，
 * 因此在界面读到新版本之前反复打开、核对、关闭，不把轮询间隔当作固定等待。
 */
const openWhenFresh = async (
  page: Page,
  openDialog: () => Promise<Locator>,
  fresh: (dialog: Locator) => Promise<boolean>,
): Promise<Locator> => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const dialog = await openDialog()
    await dialog.waitFor()
    if (await fresh(dialog)) return dialog
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    await page.waitForTimeout(300)
  }
  throw new Error('UI_SNAPSHOT_NOT_REFRESHED')
}
