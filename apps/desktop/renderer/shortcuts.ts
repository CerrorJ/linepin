/** 快捷键登记处：键位、说明与处理名集中在这里，界面提示和实际绑定不会各写一份。 */
export const shortcuts = {
  create: { key: 'n', label: '新对话' },
  palette: { key: 'k', label: '搜索与命令' },
  rail: { key: 'd', label: '任务现场' },
  stop: { key: '.', label: '停止' },
  decide: { key: 'j', label: '定位到待决定' },
  previous: { key: 'ArrowUp', label: '上一个对话' },
  next: { key: 'ArrowDown', label: '下一个对话' },
  settings: { key: ',', label: '设置' },
} as const

export type ShortcutId = keyof typeof shortcuts

export const isMac = () => document.documentElement.dataset.platform === 'darwin'

const symbols: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓' }

export const shortcutHint = (id: ShortcutId) => {
  const key = shortcuts[id].key
  const name = symbols[key] ?? key.toUpperCase()
  return isMac() ? `⌘${name}` : `Ctrl ${name}`
}

type KeyInput = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>

/** 只认单独的主修饰键；带 Alt 或 Shift 的组合留给输入法、系统和文本编辑。 */
export const matchShortcut = (event: KeyInput, mac: boolean): ShortcutId | undefined => {
  const primary = mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  if (!primary || event.altKey || event.shiftKey) return undefined
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  return (Object.keys(shortcuts) as ShortcutId[]).find((id) => shortcuts[id].key === key)
}
