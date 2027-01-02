import type { Locator, Page } from 'playwright'

/** 旧页面名映射到新侧栏：项目目录、成员（角色/团队页签）、技能与设置。 */
const pageAliases: Record<string, string> = {
  项目管理: 'projects',
  角色管理: 'roles',
  团队管理: 'teams',
  技能中心: 'skills',
  Projects: 'projects',
  Roles: 'roles',
  Teams: 'teams',
  Skills: 'skills',
}

export const navigate = async (page: Page, name: string | RegExp): Promise<void> => {
  const nav = page.getByRole('navigation', { name: /^(主导航|Main navigation)$/ })
  const alias = typeof name === 'string' ? pageAliases[name] : undefined
  if (alias === 'teams') {
    await nav.locator('button[data-page="roles"]').click()
    await page
      .getByRole('group', { name: /^(成员|Members)$/ })
      .getByRole('button', { name: /^(团队|Teams)$/ })
      .click()
    return
  }
  if (alias) return nav.locator(`button[data-page="${alias}"]`).first().click()
  await nav.getByRole('button', { name, exact: true }).and(nav.locator('button[data-page]')).click()
}

/** 只在正式设置页修改显示偏好，随后恢复此前界面或设置分区。 */
export const setDisplayPreferences = async (
  page: Page,
  values: { language?: 'en' | 'zh-CN'; theme?: 'dark' | 'light' | 'system' },
) => {
  const settings = page.locator('.settings-page')
  const previouslyOpen = await settings.isVisible()
  if (!previouslyOpen) await navigate(page, /^(设置|Settings)$/)
  const buttons = settings.locator('.settings-nav button')
  const previousSection = await buttons.evaluateAll((items) =>
    items.findIndex((item) => item.getAttribute('aria-current') === 'page'),
  )
  if (previousSection > 0) await buttons.first().click()
  if (values.language)
    await settings
      .getByRole('combobox', { name: /^(语言|Language)$/, exact: true })
      .selectOption(values.language)
  if (values.theme)
    await settings
      .getByRole('combobox', { name: /^(外观|Appearance)$/, exact: true })
      .selectOption(values.theme)
  if (!previouslyOpen)
    await settings
      .getByRole('button', { name: /^(返回工作区|Back to workspace)$/, exact: true })
      .click()
  else if (previousSection > 0) await buttons.nth(previousSection).click()
}

export const openSettingsPage = async (
  page: Page,
  section: 'kernel' | 'models' | 'backup' | 'runtime',
): Promise<void> => {
  await navigate(page, /^(设置|Settings)$/)
  const names = {
    kernel: /^(关于与诊断|About & diagnostics)$/,
    runtime: /^(执行环境|Execution environment)$/,
    backup: /^(数据与备份|Data & backups)$/,
    models: /^(模型配置|Model profile)$/,
  }
  await page
    .getByRole('navigation', { name: /^(设置分类|Settings sections)$/ })
    .getByRole('button', { name: names[section], exact: true })
    .click()
}

/** 人工请求与待处理事项都汇总在“需要你处理”页；项目不再有单独的待处理视图。 */
export const openHumanPage = async (page: Page): Promise<void> => {
  // 侧栏是 sticky：文档滚到中途时 Playwright 的“稳定”检查可能因滚动反复失败，先回到顶部。
  await page.evaluate('window.scrollTo(0, 0)')
  await page.locator('.sidebar-attention').click()
  await page.getByRole('region', { name: /^(需要你处理|Needs you)$/, exact: true }).waitFor()
}

/** 侧栏就是对话列表：按任务 ID 打开对话，较早的对话先展开“显示全部”。 */
export const openConversation = async (page: Page, taskId: string): Promise<void> => {
  const item = page.locator(`[data-sidebar-task-id="${taskId}"]`)
  if (!(await item.count())) {
    const more = page.locator('.sidebar-show-all[aria-expanded="false"]')
    for (const button of await more.all()) await button.click()
  }
  await item.first().click()
  await page.getByRole('complementary', { name: /^(任务详情|Task details)$/ }).waitFor()
}

/** 项目设置在侧栏项目的“⋯”菜单里，以对话框打开。 */
export const openProjectSettings = async (page: Page, projectId?: string) => {
  const row = projectId
    ? page.locator(`[data-sidebar-project-id="${projectId}"]`)
    : page.locator('.sidebar-project').first()
  await row.locator('.sidebar-project-row .menu-trigger').click()
  await page.getByRole('menuitem', { name: /^(项目设置|Project settings)$/ }).click()
  const dialog = page.getByRole('dialog', { name: /^(项目设置|Project settings)$/ })
  await dialog.waitFor()
  return dialog
}

/** 任务现场默认收起；已展开时不重复点击。 */
export const openTaskSite = async (page: Page) => {
  const button = page.getByRole('button', { name: /^(任务现场|Task activity)$/, exact: true })
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click()
  const site = page.getByRole('region', { name: /^(任务现场|Task activity)$/, exact: true })
  await site.waitFor()
  return site
}

/** “需要你处理”左侧选择事项，右侧显示依据与动作；同一任务有多条时按状态区分。 */
export const selectAttention = async (page: Page, taskId: string, status?: RegExp) => {
  const items = page.locator(`[data-attention-task="${taskId}"]`)
  await (status ? items.filter({ hasText: status }) : items.first()).click()
  return page.locator('.attention-detail')
}

/** 模型列表不显示版本号；测试仍等待确切版本出现，避免把旧版本当成已保存。 */
export const waitModelProfile = (page: Page, name: string, version: number) =>
  page
    .locator(`.model-profile-list [data-model-version="${version}"]`)
    .filter({ has: page.getByText(name, { exact: true }) })
    .waitFor()

/** 新对话的试用选项收在图标里；先展开才能勾选，勾完收起，避免挡住发送。 */
export const enableTrialOptions = async (form: Locator, names: string[]) => {
  const trigger = form.getByRole('button', { name: /^(试用选项|Preview options)/ })
  await trigger.click()
  for (const name of names) await form.locator(`[name=${name}]`).check()
  await trigger.click()
}
