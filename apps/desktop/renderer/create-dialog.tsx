import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { SubmissionError } from './submission-error'

interface CreateDialogProps {
  title: string
  error: string
  children: (close: () => void, resetError: () => void) => ReactNode
  primary?: boolean
  autoOpen?: boolean
  onClosed?: () => void
  trigger?: string
  disabled?: boolean
  closeIcon?: boolean
  triggerIcon?: ReactNode
  /** 触发按钮只显示图标，名称放在读屏和悬停提示里。 */
  iconOnly?: boolean
  hideTrigger?: boolean
  /** 触发按钮的次级外观；默认是带边框的普通按钮。 */
  quiet?: boolean
}

/** 原生模态框负责键盘焦点与Esc；表单提交仍由调用方等待真实内核回执。 */
export const CreateDialog = ({
  title,
  error,
  children,
  primary = true,
  autoOpen = false,
  onClosed,
  trigger,
  disabled = false,
  closeIcon = false,
  hideTrigger = false,
  triggerIcon,
  quiet = false,
  iconOnly,
}: CreateDialogProps) => {
  const dialog = useCreateDialog()
  const dismiss = () => {
    if (dialog.close()) onClosed?.()
  }
  useEffect(() => {
    if (autoOpen) dialog.show()
  }, [autoOpen, dialog.show])
  return (
    <>
      {!hideTrigger && (
        <DialogTrigger
          label={trigger ?? title}
          icon={triggerIcon}
          className={triggerClass(primary, quiet)}
          iconOnly={iconOnly}
          disabled={disabled}
          show={dialog.show}
        />
      )}
      {dialog.open && (
        <CreateDialogSurface
          dialog={dialog}
          dismiss={dismiss}
          title={title}
          error={error}
          closeIcon={closeIcon}
        >
          {children(dismiss, dialog.resetError)}
        </CreateDialogSurface>
      )}
    </>
  )
}

const DialogTrigger = ({
  label,
  icon,
  className,
  iconOnly,
  disabled,
  show,
}: {
  label: string
  icon: ReactNode
  className: string | undefined
  iconOnly: boolean | undefined
  disabled: boolean
  show: () => void
}) => {
  const { t } = useI18n()
  if (iconOnly)
    return (
      <button
        type="button"
        className="icon-button"
        data-size="sm"
        aria-label={t(label)}
        title={t(label)}
        onClick={show}
        disabled={disabled}
      >
        {icon}
      </button>
    )
  return (
    <button type="button" className={className} onClick={show} disabled={disabled}>
      {icon}
      <span>{t(label)}</span>
    </button>
  )
}

const triggerClass = (primary: boolean, quiet: boolean) => {
  if (quiet) return 'quiet'
  return primary ? 'primary' : undefined
}

interface DialogSurfaceProps {
  dialog: ReturnType<typeof useCreateDialog>
  dismiss: () => void
  title: string
  error: string
  closeIcon: boolean
  children: ReactNode
}

const CreateDialogSurface = ({
  dialog,
  dismiss,
  title,
  error,
  closeIcon,
  children,
}: DialogSurfaceProps) => {
  const { t } = useI18n()
  return (
    <dialog
      ref={dialog.element}
      className="create-dialog"
      aria-label={t(title)}
      onClose={(event) => {
        // React会沿组件树传递close；关闭交付子弹窗不能顺带关闭历史快照。
        event.stopPropagation()
        dismiss()
      }}
      onSubmitCapture={dialog.submitted}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation()
      }}
    >
      <div className="dialog-heading">
        <h2>{t(title)}</h2>
        <button
          type="button"
          className="icon-button"
          onClick={dismiss}
          aria-label={t(closeIcon ? '关闭' : '取消')}
          title={t('关闭')}
        >
          <Icon name="close" />
        </button>
      </div>
      <SubmissionError message={dialog.attempted ? error : ''} />
      {children}
    </dialog>
  )
}

const useCreateDialog = () => {
  const [open, setOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const element = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  const show = useCallback(() => {
    closing.current = false
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setAttempted(false)
    setOpen(true)
  }, [])
  useEffect(() => {
    if (open) element.current?.showModal()
  }, [open])
  return {
    element,
    open,
    attempted,
    show,
    close: () => {
      if (closing.current) return false
      closing.current = true
      // 先退出原生模态状态再归还焦点；仅卸载dialog会让点击关闭后的焦点落到body。
      element.current?.close()
      setOpen(false)
      if (trigger.current?.isConnected) trigger.current.focus()
      return true
    },
    submitted: () => setAttempted(true),
    resetError: () => setAttempted(false),
  }
}
