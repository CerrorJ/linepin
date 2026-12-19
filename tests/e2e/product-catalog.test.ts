import { conversationText, openProjectComposer, openTaskComposer } from './workflow-helpers'
import { setDisplayPreferences, openSettingsPage } from './navigation-helpers'
import { openTeamEditor, waitTeamCard } from './team-helpers'
import {
  openRoleEditor,
  goRoleStep,
  saveRoleEditor,
  waitRoleCard,
  openModelProfiles,
} from './role-helpers'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFixture, launch, quit, configure, snapshot } from './workflow-helpers'

test(
  '真实窗口：模型快照、独立对话、团队 DAG 与未就绪守卫，中英文新界面',
  { timeout: 90000 },
  async () => {
    const fixture = await createFixture()
    const application = await launch(fixture.data)
    try {
      const page = await configure(application, fixture.repository)
      const pageErrors: string[] = []
      page.on('pageerror', (error) => pageErrors.push(error.message))
      await openSettingsPage(page, 'models')
      await page.getByRole('textbox', { name: '配置名称', exact: true }).fill('版本模型')
      await page.getByRole('button', { name: '创建模型配置', exact: true }).click()
      await page
        .getByRole('option', { name: '版本模型 · v1', exact: true })
        .waitFor({ state: 'attached' })
      await page.locator('.primary-navigation [data-page="roles"]').click()
      await openRoleEditor(page, (await snapshot(page)).roles[0]!.id)
      await goRoleStep(page, 1)
      const modelId = (await snapshot(page)).models[0]!.id
      await openModelProfiles(page)
      await page
        .getByRole('combobox', { name: '模型配置', exact: true })
        .selectOption(`${modelId}@1`)
      await saveRoleEditor(page)
      await waitRoleCard(page, '测试开发者', 2)
      await openSettingsPage(page, 'models')
      await page.getByRole('combobox', { name: '编辑模型配置', exact: true }).selectOption(modelId)
      await page.getByRole('combobox', { name: '模型', exact: true }).selectOption('$custom')
      await page.getByRole('textbox', { name: '模型名称', exact: true }).fill('synthetic-model-v2')
      await page.getByRole('button', { name: '保存新版本', exact: true }).click()
      await page
        .getByRole('option', { name: '版本模型 · v2', exact: true })
        .waitFor({ state: 'attached' })
      let state = await snapshot(page)
      assert.equal(state.roles.at(-1)?.modelProfileSnapshot?.version, 1)
      assert.equal(state.roles.at(-1)?.model, '')
      assert.equal(state.models.at(-1)?.model, 'synthetic-model-v2')

      await openTeamEditor(page)
      await page.getByRole('textbox', { name: '团队名称', exact: true }).fill('产品团队')
      await page.getByRole('checkbox', { name: '测试开发者 · codex', exact: true }).check()
      await page
        .getByRole('dialog', { name: '创建团队', exact: true })
        .getByRole('button', { name: '创建团队', exact: true })
        .click()
      await waitTeamCard(page, '产品团队', 1)

      await openTaskComposer(page)
      await page
        .getByRole('textbox', { name: '任务目标', exact: true })
        .fill(conversationText('独立对话', '实现功能', '人工检查'))
      // 名称与验收条件不再单独填写：首行即名称，验收沿用消息。
      assert.equal(await page.getByRole('textbox', { name: '任务名称', exact: true }).count(), 0)
      assert.equal(await page.getByRole('textbox', { name: '验收条件', exact: true }).count(), 0)
      // 需求就是任务：新对话不再提供关联需求版本。
      assert.equal(await page.getByRole('combobox', { name: /需求/ }).count(), 0)
      await page.getByRole('button', { name: '发送', exact: true }).click()
      await page.getByRole('heading', { name: '独立对话', exact: true }).waitFor()
      state = await snapshot(page)
      assert.equal(state.tasks.at(-1)?.requirementRef ?? null, null)
      // 团队任务从项目的新对话页发起。
      await openProjectComposer(page)
      await page
        .getByLabel('执行者', { exact: true })
        .selectOption('team:' + (await snapshot(page)).teams[0]!.id)
      await page.getByRole('button', { name: '预览分工', exact: true }).click()
      await page.getByRole('textbox', { name: '团队任务名称', exact: true }).fill('依赖计划')
      await page.getByRole('textbox', { name: '团队目标', exact: true }).fill('两个角色步骤')
      await page.getByRole('textbox', { name: '团队验收条件', exact: true }).fill('全部子任务验收')
      await page.getByRole('button', { name: '添加子任务', exact: true }).click()
      for (let index = 0; index < 2; index++) {
        const step = page.locator('.plan-step').nth(index)
        await step
          .getByRole('textbox', { name: '子任务名称', exact: true })
          .fill(`步骤 ${index + 1}`)
        await step.getByRole('textbox', { name: '子任务目标', exact: true }).fill('产生实际交付')
        await step
          .getByRole('textbox', { name: '子任务验收条件', exact: true })
          .fill('人工检查文件')
        await step.getByRole('checkbox').check()
      }
      await page.getByRole('button', { name: '确认分工并执行', exact: true }).click()
      await page
        .getByRole('dialog', { name: '创建团队任务', exact: true })
        .getByRole('alert')
        .filter({ hasText: 'TEAM_DEPENDENCY_CYCLE' })
        .waitFor()
      assert.equal(
        (await snapshot(page)).tasks.filter((task) => task.purpose === 'team_parent').length,
        0,
      )
      await page.locator('.plan-step').nth(0).getByRole('checkbox').uncheck()
      await page.getByRole('button', { name: '确认分工并执行', exact: true }).click()
      await page.getByRole('heading', { name: '依赖计划', exact: true }).waitFor()
      // 团队计划保存即尝试启动；成员未启用时原位阻止，不创建 Run。
      const blocked = page.getByRole('region', { name: '暂时无法开始' })
      await blocked.getByRole('alert').filter({ hasText: '还没有试运行' }).first().waitFor()
      await blocked.getByRole('button', { name: '取消', exact: true }).click()
      assert.equal((await snapshot(page)).runs.length, 0)
      await setDisplayPreferences(page, { language: 'en' })
      // 项目没有单独的视图页签；侧栏圆点显示团队计划被拦下前的状态。
      assert.equal(await page.getByRole('group', { name: 'Project views' }).count(), 0)
      assert.deepEqual(pageErrors, [])
      await quit(application)
    } finally {
      await application.close().catch(() => undefined)
      await fixture.cleanup()
    }
  },
)
