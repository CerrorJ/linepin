import { useEffect, useRef, useState } from 'react'
import { useI18n } from './preferences'
import type { Project } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { NewConversationForm } from './new-conversation-form'

interface ConversationContext {
  project: Project
  actions: WorkspaceActions
  created: (id: string) => void
  cancel: () => void
}

export const QuickTaskCreate = ({ project, actions, created, cancel }: ConversationContext) => {
  const { t } = useI18n()
  const panel = useRef<HTMLElement>(null)
  const returnFocus = useRef(document.activeElement)
  const [attempted, setAttempted] = useState(false)
  const roles = latestVersions(actions.state?.roles ?? [])
  useEffect(() => {
    panel.current?.querySelector<HTMLTextAreaElement>('textarea[name="goal"]')?.focus()
  }, [])
  const dismiss = () => {
    cancel()
    requestAnimationFrame(() => {
      const trigger = returnFocus.current
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    })
  }
  return (
    <section
      ref={panel}
      className="quick-task-page"
      aria-label={t('新建对话')}
      onSubmitCapture={() => setAttempted(true)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') dismiss()
      }}
    >
      <div className="section-heading">
        <h1>{project.name}</h1>
        <button type="button" onClick={dismiss}>
          {t('取消')}
        </button>
      </div>
      <div className="new-conversation-input">
        {attempted && actions.error && <QuickTaskError message={t(actions.error)} />}
        <NewConversationForm
          projectId={project.id}
          roles={roles}
          actions={actions}
          saved={created}
        />
      </div>
    </section>
  )
}

const QuickTaskError = ({ message }: { message: string }) => {
  const error = useRef<HTMLParagraphElement>(null)
  useEffect(() => error.current?.focus(), [message])
  return (
    <p ref={error} role="alert" tabIndex={-1}>
      {message}
    </p>
  )
}
