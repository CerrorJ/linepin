import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react'
import { Icon, type IconName } from './icon'
import './menu.css'

export interface MenuItem {
  label: string
  icon?: IconName
  danger?: boolean
  disabled?: boolean
  className?: string
  select: () => void
}

/**
 * “⋯”菜单。浮层用原生 popover：位于顶层不被裁切，点外部、按 Esc 关闭并把焦点还给按钮
 * 都由浏览器处理；这里只补方向键移动与打开时聚焦第一项。
 */
export const Menu = ({ label, items }: { label: string; items: MenuItem[] }) => {
  const id = useId()
  const popover = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useFirstItemFocus(popover, open)
  const choose = (event: MouseEvent, item: MenuItem) => {
    event.stopPropagation()
    popover.current?.hidePopover()
    item.select()
  }
  return (
    <>
      <button
        type="button"
        className="icon-button menu-trigger"
        data-size="sm"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        popoverTarget={id}
      >
        <Icon name="more" />
      </button>
      <div
        ref={popover}
        id={id}
        popover="auto"
        className="menu-popover"
        role="menu"
        aria-label={label}
        onToggle={(event) => setOpen(event.newState === 'open')}
        onKeyDown={moveFocus}
      >
        {open &&
          items.map((item) => (
            <MenuButton key={item.label} item={item} choose={(event) => choose(event, item)} />
          ))}
      </div>
    </>
  )
}

const MenuButton = ({ item, choose }: { item: MenuItem; choose: (event: MouseEvent) => void }) => (
  <button
    type="button"
    role="menuitem"
    className={['menu-item', item.danger && 'danger', item.className].filter(Boolean).join(' ')}
    disabled={item.disabled}
    onClick={choose}
  >
    {item.icon && <Icon name={item.icon} />}
    {item.label}
  </button>
)

const useFirstItemFocus = (popover: RefObject<HTMLDivElement | null>, open: boolean) =>
  useEffect(() => {
    if (open) menuItems(popover.current)[0]?.focus()
  }, [popover, open])

const menuItems = (root: HTMLElement | null) => [
  ...(root?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []),
]

const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  const items = menuItems(event.currentTarget)
  const index = items.findIndex((item) => item === document.activeElement)
  items[(index + step + items.length) % items.length]?.focus()
}
