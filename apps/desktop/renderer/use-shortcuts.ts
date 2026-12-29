import { useEffect, useRef } from 'react'
import { focusDecision } from './focus-decision'
import { isMac, matchShortcut, type ShortcutId } from './shortcuts'

interface Handlers {
  create: () => void
  palette: () => void
  settings: () => void
}

/**
 * 全局快捷键。停止、任务现场等动作直接触发界面上的同一个按钮，
 * 因此禁用条件、版本校验和提交去重都与鼠标点击一致；按钮不在时什么也不做。
 */
export const useShortcuts = (handlers: Handlers) => {
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      const id = event.isComposing ? undefined : matchShortcut(event, isMac())
      // 模态框打开时不切换背后的页面；命令面板自己处理关闭。
      if (!id || document.querySelector('dialog[open]')) return
      event.preventDefault()
      if (!event.repeat || id === 'previous' || id === 'next') run(id, latest.current)
    }
    window.addEventListener('keydown', pressed)
    // 系统菜单占用同一组快捷键，页面收不到按键，由菜单转交。
    const unsubscribe = window.weftpilot?.onMenu((action) => {
      if (!document.querySelector('dialog[open]')) latest.current[action]()
    })
    return () => {
      window.removeEventListener('keydown', pressed)
      unsubscribe?.()
    }
  }, [])
}

const run = (id: ShortcutId, handlers: Handlers) => {
  const actions: Record<ShortcutId, () => void> = {
    ...handlers,
    rail: () => press('rail'),
    stop: () => press('stop'),
    decide: () => focusDecision(visible('[data-shortcut="accept"]')),
    previous: () => stepConversation(-1),
    next: () => stepConversation(1),
  }
  actions[id]()
}

const visible = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((item) => item.checkVisibility())

const press = (name: string) => visible(`[data-shortcut="${name}"]`)?.click()

/** 顺序就是侧栏当前显示的顺序；没有打开对话时从第一条开始。 */
const stepConversation = (step: number) => {
  const items = [...document.querySelectorAll<HTMLElement>('[data-sidebar-task-id]')]
  const current = items.findIndex((item) => item.getAttribute('aria-current') === 'page')
  const next = current < 0 ? items[0] : items[current + step]
  next?.click()
  next?.scrollIntoView({ block: 'nearest' })
}
