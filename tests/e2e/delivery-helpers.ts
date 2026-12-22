import type { Page } from 'playwright'

/** 输入框上方的验收条是交付决定的唯一入口；等待其出现并返回定位。 */
export const openDeliveryReview = async (page: Page) => {
  const card = page
    .getByRole('region', { name: /^(验收决定|Review decision)$/, exact: true })
    .filter({ has: page.getByRole('button', { name: /^(验收通过|Accept delivery)$/ }) })
    .first()
  await card.waitFor({ timeout: 90000 })
  return card
}

export const acceptDelivery = async (page: Page) => {
  const card = await openDeliveryReview(page)
  await card.getByRole('button', { name: /^(验收通过|Accept delivery)$/ }).click()
  await card
    .getByRole('button', { name: /^(验收通过|Accept delivery)$/ })
    .waitFor({ state: 'detached' })
}

/** 要求修改：退回理由写入输入框并发送，随后原位检查并新建 Run。 */
export const requestChanges = async (page: Page, reason: string) => {
  const card = await openDeliveryReview(page)
  await card.getByRole('button', { name: /^(要求修改|Request changes)$/ }).click()
  const composer = page.getByRole('form', { name: /^(下次执行输入|Next run input)$/ })
  await composer.getByRole('textbox').fill(reason)
  await composer
    .getByRole('button', { name: /^(要求修改并重新执行|Request changes and run again)$/ })
    .click()
}
