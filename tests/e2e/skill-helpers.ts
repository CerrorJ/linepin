import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { snapshot, waitForSnapshot } from './workflow-helpers'

export const skillFixtureCommits = [
  'd9b64543d28459c98f6245a2c483a3f640e10e3d',
  '55fe61b4254e8c7e1bdc2b362ee572b85043ca6c',
] as const
export const skillProofV1 = 'weftpilot-skill-integration-f936a5d1-80b9-4c0c-95da-ec75fe2d15f4\n'
export const fixtureSkillDirectory = 'tests/fixtures/skills/weftpilot-verification'

/** 界面只从公开目录登记来源；测试需要固定的旧提交，经同一命名接口登记，再走真实下载与界面确认。 */
export const importFixtureSkill = async (page: Page, version: 1 | 2 = 1) => {
  await page.locator('.primary-navigation [data-page="skills"]').click()
  await page.getByRole('button', { name: /^(添加技能|Add skills)$/, exact: true }).click()
  const saved = (await snapshot(page)).skillSources[0]
  await page.evaluate(
    async (input) =>
      window.weftpilot!.workflow.saveSkillSource({ key: crypto.randomUUID(), input }),
    {
      ...(saved && { id: saved.id }),
      expectedVersion: version - 1,
      name: '纬舟原创验收技能',
      repository: 'https://github.com/CerrorJ/linepin',
      commit: skillFixtureCommits[version - 1]!,
    },
  )
  const sources = await waitForSnapshot({
    page,
    timeout: 10000,
    predicate: (state) => state.skillSources.length === version,
  })
  const source = sources.skillSources.find((item) => item.version === version)!
  await page.evaluate(
    async (input) => window.weftpilot!.workflow.importSkill({ key: crypto.randomUUID(), input }),
    {
      sourceId: source.id,
      sourceVersion: source.version,
      directory: fixtureSkillDirectory,
      licensePath: `${fixtureSkillDirectory}/LICENSE`,
    },
  )
  const result = await waitForSnapshot({
    page,
    timeout: 60000,
    predicate: (state) =>
      state.skillImports.some(
        (item) =>
          item.source.version === version && ['preview_ready', 'failed'].includes(item.state),
      ),
  })
  const item = result.skillImports.find((item) => item.source.version === version)!
  assert.equal(item.state, 'preview_ready', item.failureCode ?? 'download failed')
  assert.ok(item.package)
  assert.equal(
    result.skills.some((skill) => skill.id === item.id),
    false,
  )
  await openSkillDetail(page, item.id)
  const record = page.locator(`[data-import-id="${item.id}"]`)
  await record.getByRole('button', { name: '确认安装此版本', exact: true }).click()
  assert.equal(
    (await snapshot(page)).skills.some((skill) => skill.id === item.id),
    false,
  )
  await record.getByRole('checkbox').check()
  await record.getByRole('button', { name: '确认安装此版本', exact: true }).click()
  const installed = await waitForSnapshot({
    page,
    timeout: 10000,
    predicate: (state) => state.skills.some((skill) => skill.id === item.id),
  })
  await page
    .getByRole('dialog', { name: '技能版本详情', exact: true })
    .getByRole('button', { name: '关闭', exact: true })
    .click()
  // 内核已安装回执早于下一次界面轮询；等实际卡片反映安装后再切换已安装视图。
  await page
    .locator(`[data-catalog-id="${item.id}"]`)
    .getByText('已安装', { exact: true })
    .waitFor()
  return installed.skills.find((skill) => skill.id === item.id)!
}

export const openSkillDetail = async (page: Page, id: string) => {
  await page
    .locator(`[data-catalog-id="${id}"]`)
    .getByRole('button', { name: /^(查看详情|View details)$/, exact: true })
    .click()
  const dialog = page.getByRole('dialog', {
    name: /^(技能版本详情|Skill version details)$/,
    exact: true,
  })
  // React先挂载dialog再由effect调用showModal；不能在原生弹窗打开前发送Esc。
  await dialog.waitFor({ state: 'visible' })
  return dialog
}
