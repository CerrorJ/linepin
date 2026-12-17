import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

export const SidebarMenu = ({
  label,
  children,
}: {
  label: string
  children: (close: () => void) => ReactNode
}) => {
  const { open, close, toggle, root, trigger } = useSidebarMenu()
  return (
    <div className="sidebar-project-menu" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="sidebar-project-more"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      {open && (
        <div className="sidebar-menu-popover" role="menu" aria-label={label}>
          {children(close)}
        </div>
      )}
    </div>
  )
}

const useSidebarMenu = () => {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    trigger.current?.focus()
  }, [])
  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, close])
  return { open, close, toggle: () => setOpen((value) => !value), root, trigger }
}
