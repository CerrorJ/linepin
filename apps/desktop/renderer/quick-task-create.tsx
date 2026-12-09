import { useEffect, useRef, useState } from 'react'
import { useI18n } from './preferences'
import { TaskCreateForm, type CreateContext } from './task-create'

export const QuickTaskCreate = ({
  context,
  cancel,
}: {
  context: CreateContext
  cancel: () => void
}) => {
  const { t } = useI18n()
  const panel = useRef<HTMLElement>(null)
  const [project, setProject] = useState('')
  const [attempted, setAttempted] = useState(false)
  const projectId = project || context.initialProjectId || context.projects[0]?.id || ''
  useEffect(() => {
    panel.current?.querySelector<HTMLTextAreaElement>('textarea[name="goal"]')?.focus()
  }, [])
  const dismiss = () => {
    cancel()
    requestAnimationFrame(() =>
      document.querySelector<HTMLButtonElement>('.sidebar-launch')?.focus(),
    )
  }
  return (
    <section
      ref={panel}
      className="quick-task-page"
      aria-label={t('发起任务')}
      onSubmitCapture={() => setAttempted(true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') dismiss()
      }}
    >
      <div className="section-heading">
        <h1>{t('发起任务')}</h1>
        <button type="button" onClick={dismiss}>
          {t('取消')}
        </button>
      </div>
      {attempted && context.actions.error && <p role="alert">{t(context.actions.error)}</p>}
      <TaskCreateForm
        context={{ ...context, quick: true }}
        selection={{ projectId, selectProject: setProject }}
        saved={(id) => context.onCreated?.(id)}
      />
    </section>
  )
}
