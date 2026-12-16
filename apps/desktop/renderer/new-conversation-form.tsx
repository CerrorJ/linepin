import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
import { submitTask, TaskCreationDetails, TaskRoleSelect } from './task-create'
import { useLaunchRequests } from './launch-requests'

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
  const launches = useLaunchRequests()
  // 发送即执行：任务创建回执后登记启动意图，任务页原位完成检查与启动。
  const created = (id: string) => {
    launches.request(id)
    saved(id)
  }
  return (
    <form
      className="new-conversation-composer"
      onSubmit={(event) =>
        submitTask(event, { actions, projectId, requirement: undefined, quick: true }, created)
      }
    >
      <ConversationPrompt />
      <ExamplePrompts />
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
          {t('发送')}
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

const examples = [
  '阅读这个项目，说明它的结构和主要模块',
  '找出并修复一个失败的测试',
  '为最近改动补充单元测试',
] as const

/** 示例只填入输入框，不自动发送；用户确认后再执行。 */
const ExamplePrompts = () => {
  const { t } = useI18n()
  return (
    <div className="example-prompts" role="group" aria-label={t('示例')}>
      {examples.map((text) => (
        <button
          type="button"
          key={text}
          onClick={(event) => {
            const field = event.currentTarget.form?.elements.namedItem('goal')
            if (!(field instanceof HTMLTextAreaElement)) return
            field.value = t(text)
            field.focus()
          }}
        >
          {t(text)}
        </button>
      ))}
    </div>
  )
}
