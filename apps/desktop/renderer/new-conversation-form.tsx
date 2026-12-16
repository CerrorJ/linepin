import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
import { submitTask, TaskRoleSelect } from './task-create'
import { useLaunchRequests } from './launch-requests'
import { latestVersions } from './object-versions'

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
      onSubmit={(event) => submitTask(event, { actions, projectId }, created)}
    >
      <div className="new-conversation-box">
        <ConversationPrompt />
        <details>
          <summary>{t('名称与验收条件（可选）')}</summary>
          <TextField label={t('任务名称')} name="title" optional />
          <TextField label={t('验收条件')} name="criteria" multiline optional />
          <small>{t('验收条件留空时，沿用首条消息的要求。')}</small>
        </details>
        <div className="new-conversation-actions">
          <TaskRoleSelect roles={roles} teams={latestVersions(actions.state?.teams ?? [])} />
          <SendButton label={t('发送')} disabled={actions.busy || !roles.length} />
        </div>
      </div>
      <ExamplePrompts />
    </form>
  )
}

/** 与对话内输入框一致的圆角图标按钮；文字作为可访问名称。 */
const SendButton = ({ label, disabled }: { label: string; disabled: boolean }) => (
  <button
    type="submit"
    className="new-conversation-send"
    aria-label={label}
    title={label}
    disabled={disabled}
  >
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M8 13V3m-4 4 4-4 4 4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </button>
)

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
