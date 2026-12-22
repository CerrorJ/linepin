import { useLayoutEffect, useRef, type RefObject } from 'react'

/** 距离底部小于这个值视为“正在看最新内容”，新内容到达时继续跟随。 */
const followDistance = 48

/**
 * 打开对话时直接落在用户要看的位置：待处理的审批、待验收的结论，否则是最新一条。
 * 只在切换对话、出现新的焦点时定位一次；用户往上翻阅后，新内容不会抢走滚动位置。
 */
export const useConversationScroll = (
  taskId: string,
  anchor: string,
): RefObject<HTMLElement | null> => {
  const container = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = container.current
    if (!element) return
    let following = land(element)
    let height = element.scrollHeight
    const scrolled = () => {
      // 内容变高也会触发一次 scroll；只有高度未变时才是用户自己在滚动。
      if (element.scrollHeight === height) following = atBottom(element)
    }
    const observer = new ResizeObserver(() => {
      if (following) element.scrollTop = element.scrollHeight
      height = element.scrollHeight
    })
    element.addEventListener('scroll', scrolled, { passive: true })
    // 内容都在唯一的子容器里；观察它就能感知回复增长、改动展开等高度变化。
    if (element.firstElementChild) observer.observe(element.firstElementChild)
    return () => {
      element.removeEventListener('scroll', scrolled)
      observer.disconnect()
    }
  }, [taskId, anchor])
  return container
}

const atBottom = (element: HTMLElement) =>
  element.scrollHeight - element.scrollTop - element.clientHeight < followDistance

/** 返回落点之后是否应当跟随最新内容；停在审批或结论处时不跟随。 */
const land = (element: HTMLElement) => {
  const targets = element.querySelectorAll<HTMLElement>('[data-conversation-focus]')
  const target = targets[targets.length - 1]
  if (!target) {
    element.scrollTop = element.scrollHeight
    return true
  }
  const offset = target.getBoundingClientRect().top - element.getBoundingClientRect().top
  element.scrollTop += offset - 16
  return false
}
