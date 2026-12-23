import { useEffect, useRef } from 'react'
import { useI18n } from './preferences'
import { validationMessage } from './validation-message'

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const isField = (target: EventTarget | null): target is Field =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLSelectElement ||
  target instanceof HTMLTextAreaElement

/**
 * 用字段下方的提示替代浏览器原生气泡：文字跟随应用语言，外观跟随主题。
 * 只接管提示方式，是否允许提交仍由原生校验决定。
 */
export const useInlineValidation = (): void => {
  const { t } = useI18n()
  const translate = useRef(t)
  useEffect(() => {
    translate.current = t
  }, [t])
  useEffect(() => installInlineValidation((text) => translate.current(text)), [])
}

const installInlineValidation = (t: (text: string) => string) => {
  const hints = new Map<Field, HTMLElement>()
  const clear = (field: Field) => {
    hints.get(field)?.remove()
    if (hints.delete(field)) field.removeAttribute('aria-invalid')
  }
  const show = (field: Field) => {
    clear(field)
    hints.set(field, placeHint(field, t(messageFor(field))))
    field.setAttribute('aria-invalid', 'true')
  }
  const listeners = new AbortController()
  const options = { capture: true, signal: listeners.signal }
  document.addEventListener('invalid', invalidHandler(show), options)
  // 必填条件可能取决于其他字段，也可能由按钮代填；等界面更新后再清除已经满足的提示。
  const recheck = () =>
    setTimeout(() => {
      for (const field of hints.keys()) if (!field.isConnected || field.validity.valid) clear(field)
    })
  const edited = (event: Event) => {
    if (isField(event.target)) clear(event.target)
    recheck()
  }
  for (const type of ['input', 'change']) document.addEventListener(type, edited, options)
  document.addEventListener('click', recheck, options)
  return () => {
    listeners.abort()
    for (const field of hints.keys()) clear(field)
  }
}

const messageFor = (field: Field) =>
  validationMessage({
    type: field.type,
    validity: field.validity,
    patternHint: field.dataset.patternHint,
  })

/** 一次提交会逐个字段触发 invalid，只聚焦第一个。 */
const invalidHandler = (show: (field: Field) => void) => {
  let first: Field | undefined
  return (event: Event) => {
    if (!isField(event.target)) return
    event.preventDefault()
    show(event.target)
    if (first) return
    first = event.target
    // 立即聚焦，提示出现时焦点已经就位；此时仍隐藏的字段无法聚焦，留到下面补做。
    const focused = reveal(first)
    // 每个监听器结束后都会清空微任务，用宏任务才能等到整批事件结束、隐藏的表单区域展开。
    setTimeout(() => {
      if (first?.isConnected && !focused) reveal(first)
      first = undefined
    })
  }
}

/** 返回字段是否真正得到焦点；所在区域隐藏时浏览器会忽略聚焦。 */
const reveal = (field: Field): boolean => {
  const details = field.closest('details')
  if (details) details.open = true
  const anchor = field.closest('label') ?? field
  anchor.scrollIntoView({ block: 'nearest' })
  field.focus({ preventScroll: true })
  return document.activeElement === field
}

const placeHint = (field: Field, message: string): HTMLElement => {
  const hint = document.createElement('p')
  hint.className = 'field-validation-error'
  hint.textContent = message
  const label = field.closest('label')
  // 勾选项的标签是一行文字，提示放进去会挤乱换行，因此排在整行之后。
  if (label && field.type !== 'checkbox') label.append(hint)
  else (label ?? field).after(hint)
  return hint
}
