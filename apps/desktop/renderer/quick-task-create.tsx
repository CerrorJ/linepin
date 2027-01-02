import { useEffect, useRef, useState } from 'react'
import { useI18n } from './preferences'
import type { WorkspaceActions } from './use-workspace'
import { NewConversationForm } from './new-conversation-form'
import { ExecutorSetup } from './executor-setup'
import { selectableRoles } from './active-roles'
import { projectLabel, directWorkspace, workspaceProject } from './direct-workspace'
import type { DraftStore } from './conversation-drafts'

interface ConversationContext {
  drafts: DraftStore
  workspace: string
  selectWorkspace: (workspace: string) => void
  actions: WorkspaceActions
  created: (id: string) => void
  cancel: () => void
  openMembers: () => void
}

export const QuickTaskCreate = ({
  drafts,
  workspace,
  selectWorkspace,
  actions,
  created,
  cancel,
  openMembers,
}: ConversationContext) => {
  const { t } = useI18n()
  const { panel, dismiss } = usePanelFocus(cancel)
  const [attempted, setAttempted] = useState(false)
  return (
    <section
      ref={panel}
      className="quick-task-page"
      aria-label={t('新建对话')}
      onSubmitCapture={() => setAttempted(true)}
      onKeyDown={(event) => {
        // 先收起打开着的说明浮层，再按一次才离开页面。
        if (event.key === 'Escape' && !event.currentTarget.querySelector(':popover-open')) dismiss()
      }}
    >
      <header className="quick-task-intro">
        <h1>
          {workspace === directWorkspace
            ? t('新对话')
            : projectLabel(workspaceProject(actions.state, workspace), t)}
        </h1>
      </header>
      <div className="new-conversation-input">
        {attempted && actions.error && <QuickTaskError message={t(actions.error)} />}
        <ExecutorNotice actions={actions} openMembers={openMembers} />
        {actions.state && (
          <NewConversationForm
            workspace={workspace}
            selectWorkspace={selectWorkspace}
            state={actions.state}
            actions={actions}
            saved={created}
            drafts={drafts}
          />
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
}) => {
  const state = actions.state
  if (!state || state.roles.some((role) => role.builtin) || selectableRoles(state).length)
    return null
  return <ExecutorSetup actions={actions} openMembers={openMembers} />
}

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
