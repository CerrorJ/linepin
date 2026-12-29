import { dialog, shell, type BrowserWindow } from 'electron'
import type { LinkInput } from '../../../packages/system-bridge/desktop-contract'

/** 本次打开应用期间用户同意过的网站，不写入磁盘。 */
const approved = new Set<string>()

/**
 * 回复里的链接由执行者生成，显示的文字可能与实际地址不同，
 * 因此每个网站第一次打开前都由系统对话框显示完整地址。
 */
export const openExternalLink = async (
  window: BrowserWindow,
  input: LinkInput,
): Promise<{ opened: boolean }> => {
  const url = new URL(input.url)
  if (!approved.has(url.origin) && !(await confirm(window, url, input.language === 'en')))
    return { opened: false }
  approved.add(url.origin)
  await shell.openExternal(url.href)
  return { opened: true }
}

const confirm = async (window: BrowserWindow, url: URL, english: boolean): Promise<boolean> => {
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    message: english ? `Open ${url.host} in your browser?` : `在浏览器中打开 ${url.host}？`,
    detail: url.href.slice(0, 1000),
    buttons: english ? ['Open', 'Cancel'] : ['打开', '取消'],
    defaultId: 0,
    cancelId: 1,
  })
  return response === 0
}
