import { useEffect, useRef, useState } from 'react'
import { useI18n } from './preferences'
import type { Project } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { NewConversationForm } from './new-conversation-form'
import { ExecutorSetup } from './executor-setup'
import { enabledRoles } from './default-executors'
import { TeamTaskCreate } from './team-task-create'

interface ConversationContext {
  project: Project
  actions: WorkspaceActions
  created: (id: string) => void
  cancel: () => void
  openMembers: () => void
}

export const QuickTaskCreate = ({
  project,
  actions,
  created,
  cancel,
  openMembers,
}: ConversationContext) => {
  const { t } = useI18n()
  const { panel, dismiss } = usePanelFocus(cancel)
  const [attempted, setAttempted] = useState(false)
  const roles = latestVersions(actions.state?.roles ?? [])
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
      <header className="quick-task-intro">
        <h1>{project.name}</h1>
        <p>{t('描述要做的事，发送后立即开始执行。')}</p>
      </header>
      <div className="new-conversation-input">
        {attempted && actions.error && <QuickTaskError message={t(actions.error)} />}
        <ExecutorNotice actions={actions} openMembers={openMembers} />
        <NewConversationForm
          projectId={project.id}
          roles={roles}
          actions={actions}
          saved={created}
        />
        {actions.state && actions.state.teams.length > 0 && (
          // 团队计划有自己的表单，不能嵌在输入框表单里，放在输入框下方。
          <div className="quick-task-more">
            <TeamTaskCreate
              state={actions.state}
              project={project}
              actions={actions}
              onCreated={created}
            />
          </div>
        )}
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

const ExecutorNotice = ({
  actions,
  openMembers,
}: {
  actions: WorkspaceActions
  openMembers: () => void
}) =>
  actions.state && !enabledRoles(actions.state).length ? (
    <ExecutorSetup actions={actions} openMembers={openMembers} />
  ) : null

/** 打开时聚焦输入框；关闭后把焦点还给打开它的入口。 */
const usePanelFocus = (cancel: () => void) => {
  const panel = useRef<HTMLElement>(null)
  const returnFocus = useRef(document.activeElement)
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
  return { panel, dismiss }
}
