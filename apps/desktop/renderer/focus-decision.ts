const waitLimit = 5000

/**
 * 批准与验收只移动焦点，由用户看清后按回车确认，避免一个组合键就放行操作。
 * 其他操作提交期间按钮会短暂禁用，浏览器不聚焦禁用按钮；等它恢复再定位，
 * 用户此时按键或点击别处则放弃，不抢走新的焦点。
 */
export const focusDecision = (target: HTMLElement | undefined) => {
  if (!target) return
  if (!target.matches(':disabled')) return moveFocus(target)
  const stop = new AbortController()
  const observer = new MutationObserver(() => {
    if (target.matches(':disabled')) return
    stop.abort()
    if (target.isConnected) moveFocus(target)
  })
  observer.observe(target, { attributeFilter: ['disabled'] })
  const timer = setTimeout(() => stop.abort(), waitLimit)
  stop.signal.addEventListener('abort', () => {
    observer.disconnect()
    clearTimeout(timer)
  })
  for (const type of ['keydown', 'pointerdown'])
    window.addEventListener(type, () => stop.abort(), { signal: stop.signal, capture: true })
}

const moveFocus = (target: HTMLElement) => {
  target.scrollIntoView({ block: 'nearest' })
  target.focus({ focusVisible: true } as FocusOptions)
}
