import type { Locator, Page } from 'playwright'

export const roleDialog = (page: Page) =>
  page.getByRole('dialog', {
    name: /^(创建角色|编辑角色配置|Create role|Edit role configuration)$/,
  })

export const openModelProfiles = async (page: Page) => {
  const summary = roleDialog(page).getByText(
    /^(使用保存的模型配置|Use a saved model configuration)$/,
  )
  if (!(await summary.evaluate((element) => element.closest('details')?.open)))
    await summary.click()
}

/** 用可见卡片的名称与版本等待真实回执投影，不再依赖已移除的快捷下拉。 */
export const waitRoleCard = async (page: Page, name: string, version: number) => {
  const card = page.getByRole('article', { name, exact: true })
  await page
    .getByRole('article', { name, exact: true })
    .and(page.locator(`[data-role-version="${version}"]`))
    .waitFor()
  return card
}

/** 成员的低频动作收在“⋯”菜单里。 */
export const chooseMemberAction = async (card: Locator, name: string | RegExp) => {
  await card.locator('.menu-trigger').click()
  await card.getByRole('menuitem', { name, exact: true }).click()
}

/** 保存后的确切版本由编辑器回显；版本号只在标记里，不在界面上占位置。 */
export const savedRole = (page: Page, version?: number) =>
  roleDialog(page).locator(version ? `.role-saved[data-role-version="${version}"]` : '.role-saved')

/** 测试走正式角色创建入口，不从隐藏字段或旧版平铺表单绕过用户流程。 */
export const openRoleEditor = async (page: Page, id?: string) => {
  if (id) {
    await page
      .locator(`[data-role-id="${id}"]`)
      .getByRole('button', {
        name: /^(编辑角色配置|Edit role configuration) · /,
      })
      .click()
  } else await page.getByRole('button', { name: /^(创建角色|Create role)$/, exact: true }).click()
  await roleDialog(page).waitFor()
}

/** 单份草稿直接继续；多份时按用户看到的确切名称显式选择。 */
export const resumeRoleDraft = async (page: Page, name?: string) => {
  await page.getByRole('button', { name: /^(继续角色草稿|Continue role draft)$/ }).click()
  if (name) {
    const picker = page.getByRole('dialog', { name: /^(继续角色草稿|Continue role draft)$/ })
    await picker.getByRole('button').filter({ hasText: name }).click()
  }
  await roleDialog(page).waitFor()
}

export const goRoleStep = async (page: Page, step: number) => {
  const dialog = roleDialog(page)
  const visible = dialog.locator('[data-role-step]:visible')
  let current = Number(await visible.getAttribute('data-role-step'))
  if (current === 2) {
    await dialog.getByRole('button', { name: /^(返回编辑|Back to editing)$/, exact: true }).click()
    current = 1
  }
  const target = step === 0 ? 0 : 1
  if (current !== target) {
    const label = target === 1 ? /^(下一步|Next)$/ : /^(上一步|Previous)$/
    await dialog.getByRole('button', { name: label, exact: true }).click()
  }
  await dialog.locator(`[data-role-step="${target}"]`).waitFor({ state: 'visible' })
  const option = step === 2 ? 'skills' : step === 4 ? 'feishu' : undefined
  if (option) {
    const details = dialog.locator(`details[data-role-options="${option}"]`)
    if ((await details.getAttribute('open')) === null) await details.locator('summary').click()
  }
}

export const saveRoleEditor = async (page: Page) => {
  await goRoleStep(page, 5)
  const dialog = roleDialog(page)
  await dialog
    .getByRole('button', {
      name: /^(保存角色配置|保存新版本|Save role configuration|Save new version)$/,
      exact: true,
    })
    .click()
  await savedRole(page).waitFor()
  await dialog
    .getByRole('button', { name: /^(关闭配置|Close configuration)$/, exact: true })
    .click()
  await dialog.waitFor({ state: 'detached' })
}
