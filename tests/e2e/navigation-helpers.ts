import type { Page } from 'playwright'

export const navigate = async (page: Page, name: string | RegExp): Promise<void> => {
  const nav = page.getByRole('navigation', { name: /^(主导航|Main navigation)$/ })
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
  section: 'kernel' | 'models' | 'feishu',
): Promise<void> => {
  await navigate(page, /^(设置|Settings)$/)
  const names = {
    kernel: /^(内核信息|Kernel)$/,
    models: /^(模型配置|Model profile)$/,
    feishu: /^(飞书连接|Feishu connection)$/,
  }
  await page
    .getByRole('navigation', { name: /^(设置分类|Settings sections)$/ })
    .getByRole('button', { name: names[section], exact: true })
    .click()
  if (section === 'feishu') await page.locator('.legacy-feishu summary').click()
}

export const openHumanPage = async (page: Page): Promise<void> => {
  await navigate(page, /^(任务|Tasks)$/)
  await page.getByRole('button', { name: /^(待处理|Needs your input)$/, exact: true }).click()
}

export const openProjectRequirements = async (page: Page, projectId: string): Promise<void> => {
  const project = page
    .locator(`[data-sidebar-project-id="${projectId}"] .sidebar-project-row button`)
    .first()
  if (await project.isVisible()) {
    await project.click()
  } else {
    await navigate(page, /^(项目管理|Projects)$/)
    await page.locator(`[data-project-id="${projectId}"] .project-card-main`).click()
  }
  await page
    .getByRole('group', { name: /^(项目视图|Project views)$/ })
    .getByRole('button', { name: /^(需求|Requirements)$/, exact: true })
    .click()
}
