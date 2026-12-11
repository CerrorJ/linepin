import type { RoleVersion } from '@weftpilot/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
import { submitTask, TaskCreationDetails, TaskRoleSelect } from './task-create'

export const NewConversationForm = ({
  projectId,
  roles,
  actions,
  saved,
}: {
  projectId: string
  roles: RoleVersion[]
  actions: WorkspaceActions
  saved: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <form
      className="new-conversation-composer"
      onSubmit={(event) =>
        submitTask(event, { actions, projectId, requirement: undefined, quick: true }, saved)
      }
    >
      <ConversationPrompt />
      <details>
        <summary>{t('名称与需求（可选）')}</summary>
        <TaskCreationDetails
          actions={actions}
          projectId={projectId}
          requirement={undefined}
          title=""
          quick
        />
        <TextField label={t('验收条件')} name="criteria" multiline optional />
        <small>{t('验收条件留空时，沿用首条消息的要求。')}</small>
      </details>
      <div className="new-conversation-actions">
        <TaskRoleSelect roles={roles} />
        <button type="submit" className="primary" disabled={actions.busy || !roles.length}>
          {t('创建对话')}
        </button>
      </div>
    </form>
  )
}

const ConversationPrompt = () => {
  const { t } = useI18n()
  return (
    <textarea
      name="goal"
      aria-label={t('任务目标')}
      placeholder={t('这次想做什么？')}
      rows={3}
      maxLength={20000}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.currentTarget.form?.requestSubmit()
      }}
      required
    />
  )
}
