import { useId, useRef, useState, type KeyboardEvent } from 'react'

const storageKey = 'linepin.taskRail'
/** 与样式中的断点一致：更窄时任务现场盖住对话，不能一打开对话就展开。 */
const sideBySide = '(min-width: 881px)'

/** 只记住界面偏好；默认收起，把宽度留给对话。存储不可用时本次会话仍可切换。 */
const readOpen = () => {
  try {
    return localStorage.getItem(storageKey) === 'open' && matchMedia(sideBySide).matches
  } catch {
    return false
  }
}

const rememberOpen = (open: boolean) => {
  try {
    localStorage.setItem(storageKey, open ? 'open' : 'closed')
  } catch {
    /* 存储不可用时不记忆。 */
  }
}

export const useTaskRail = () => {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(readOpen)
  const change = (value: boolean) => {
    setOpen(value)
    if (matchMedia(sideBySide).matches) rememberOpen(value)
  }
  return {
    id,
    button,
    open,
    toggle: () => change(!open),
    escape: (event: KeyboardEvent<HTMLElement>) => {
      // 只有覆盖式的窄窗口用 Esc 收起；并排显示时 Esc 不应改变布局。
      if (event.key !== 'Escape' || !open || matchMedia(sideBySide).matches) return
      event.stopPropagation()
      event.preventDefault()
      change(false)
      button.current?.focus()
    },
  }
}
