import type { Page } from 'playwright'

/** 旧页面名映射到新侧栏：项目目录、成员（执行者/团队页签）、技能与设置。 */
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
  section: 'kernel' | 'models' | 'feishu' | 'backup' | 'runtime',
): Promise<void> => {
  await navigate(page, /^(设置|Settings)$/)
  const names = {
    kernel: /^(关于与诊断|About & diagnostics)$/,
    runtime: /^(执行环境|Execution environment)$/,
    backup: /^(数据与备份|Data & backups)$/,
    models: /^(模型配置|Model profile)$/,
    feishu: /^(飞书连接|Feishu connection)$/,
  }
  await page
    .getByRole('navigation', { name: /^(设置分类|Settings sections)$/ })
    .getByRole('button', { name: names[section], exact: true })
    .click()
  if (section === 'kernel')
    await page.getByText(/^(详细诊断与报告|Technical details and report)$/).click()
  if (section === 'feishu') await page.locator('.legacy-feishu summary').click()
}

export const openHumanPage = async (page: Page, projectId?: string): Promise<void> => {
  await openProjectChats(page, projectId)
  await page.getByRole('button', { name: /^(待处理|Needs your input)$/, exact: true }).click()
}

export const openProjectChats = async (page: Page, projectId?: string): Promise<void> => {
  await openProject(page, projectId)
  await projectView(page, /^(项目对话|Chats)$/).click()
}

export const openProjectRequirements = async (page: Page, projectId: string): Promise<void> => {
  await openProject(page, projectId)
  await projectView(page, /^(需求|Requirements)$/).click()
}

const projectView = (page: Page, name: RegExp) =>
  page
    .getByRole('group', { name: /^(项目视图|Project views)$/ })
    .getByRole('button', { name, exact: true })

const openProject = async (page: Page, projectId?: string) => {
  const sidebar = page.locator(
    projectId ? `[data-sidebar-project-id="${projectId}"]` : '.sidebar-project',
  )
  const button = sidebar.first().locator('.sidebar-project-row button').first()
  if (await button.isVisible()) {
    await button.click()
    return
  }
  await navigate(page, '项目管理')
  const card = projectId
    ? page.locator(`[data-project-id="${projectId}"] .project-card-main`)
    : page.locator('.project-card-main').first()
  await card.click()
}
