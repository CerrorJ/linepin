import { ContextPicker } from './context-picker'
import { useRef, type FormEvent } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import type { DraftStore } from './conversation-drafts'
import { directWorkspace, resolveProject, workspaceProject } from './direct-workspace'
import { cliDisplayName } from './default-executors'
import { AttachButton, AttachmentList } from './attachment-field'
import { useAttachments } from './use-attachments'
import { ConversationWorkspace } from './conversation-workspace'
import { resolveExecutor, type ExecutorChoice } from './executor-choice'
import { ExecutorFields } from './executor-fields'
import { HistorySessionPicker } from './history-session'
import { useLaunchRequests } from './launch-requests'
import { startConversation, suggestedTitle } from './conversation-submission'

interface Context {
  /** 项目 ID，或不选项目时的占位；草稿也按它区分。 */
  workspace: string
  selectWorkspace: (workspace: string) => void
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  saved: (id: string) => void
  drafts: DraftStore
}

const useConversation = (props: Context) => {
  const { workspace, selectWorkspace, state, actions, saved, drafts } = props
  const launches = useLaunchRequests()
  const pending = useRef(false)
  const draft = drafts.read(workspace)
  const choice = resolveExecutor(state, draft)
  // 换了 CLI 就打不开原来的会话；换回来时仍保留之前的选择。
  const history = draft.history?.cli === choice.cli ? draft.history : undefined
  const change = (patch: Partial<typeof draft>) => drafts.write(workspace, patch)
  const attachments = useAttachments(draft.attachments, (update) =>
    drafts.attach(workspace, update),
  )
  // 写到一半才改执行位置时把内容带过去；目标处已有草稿则保留各自的，不覆盖。
  const move = (next: string) => {
    if (draft.goal && !drafts.read(next).goal) {
      drafts.write(next, { ...draft, history: undefined })
      change({ goal: '', guidance: '', attachments: [] })
    }
    selectWorkspace(next)
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (actions.busy || attachments.uploading || pending.current) return
    pending.current = true
    const form = new FormData(event.currentTarget)
    const goal = draft.goal.trim()
    try {
      const project = await resolveProject(actions, workspace)
      if (!project) return
      const id = await startConversation(actions, {
        project,
        choice,
        title: suggestedTitle(goal),
        goal,
        acceptanceCriteria: goal,
        guidance: draft.guidance,
        history,
        nativeApproval: form.has('nativeApproval'),
        claudeTools: form.has('claudeTools'),
        attachments: draft.attachments,
      })
      if (!id) return
      launches.request(id)
      // 只清掉本次内容；引擎和角色留作下一次对话的起点。
      change({ goal: '', guidance: '', history: undefined, attachments: [] })
      saved(id)
    } finally {
      pending.current = false
    }
  }
  return { draft, choice, history, attachments, change, move, submit }
}

export const NewConversationForm = (props: Context) => {
  const { workspace, state, actions } = props
  const { t } = useI18n()
  const { draft, choice, history, attachments, change, move, submit } = useConversation(props)
  const project = workspaceProject(state, workspace)
  return (
    <form className="new-conversation-composer" onSubmit={(event) => void submit(event)}>
      <div
        className="new-conversation-box"
        data-dragging={attachments.dragging}
        {...attachments.handlers}
      >
        <Prompt
          value={draft.goal}
          change={(goal) => change({ goal })}
          choice={choice}
          busy={actions.busy}
        />
        <AttachmentList attachments={attachments} />
        <div className="new-conversation-actions">
          <AttachButton attachments={attachments} disabled={actions.busy} />
          {project && (
            <ContextPicker
              state={state}
              projectId={project.id}
              value={draft.goal}
              change={(goal) => change({ goal })}
            />
          )}
          <ExecutorFields state={state} choice={choice} change={change} disabled={actions.busy} />
          <button type="submit" className="primary" disabled={actions.busy}>
            {t('发送')}
          </button>
        </div>
      </div>
      {choice.role?.permission !== 'read-only' && (
        <NativeOptIn key={workspace} disabled={actions.busy} claude={choice.cli === 'claude'} />
      )}
      {choice.team && (
        <TeamGuidance value={draft.guidance} change={(guidance) => change({ guidance })} />
      )}
      <NewContext {...{ state, workspace, move, project, choice, history, change, actions }} />
      <Suggestions {...{ draft, choice, workspace, change }} />
    </form>
  )
}

/** 默认由负责人自行决定怎么分工；用户有明确想法时可以写下来，内核会作为依据交给负责人。 */
const TeamGuidance = ({ value, change }: { value: string; change: (value: string) => void }) => {
  const { t } = useI18n()
  return (
    <details className="team-guidance">
      <summary>{t('分工说明（可选）')}</summary>
      <textarea
        aria-label={t('分工说明（可选）')}
        placeholder={t('例如：先让设计出方案，再开发，最后由测试复核')}
        rows={2}
        maxLength={8000}
        value={value}
        onChange={(event) => change(event.target.value)}
      />
      <p className="field-note">{t('不填时由负责人决定派给谁、分几步，并在团队内部验收。')}</p>
    </details>
  )
}

const projectExamples = [
  '阅读这个项目，说明它的结构和主要模块',
  '找出并修复一个失败的测试',
  '为最近改动补充单元测试',
]

const directExamples = ['查一个技术问题并给出结论', '写一个小脚本并运行', '起草一份文档']

/** 示例只填入输入框，不自动发送；用户确认后再执行。 */
const ExamplePrompts = ({
  team,
  workspace,
  fill,
}: {
  workspace: string
  team: boolean
  fill: (value: string) => void
}) => {
  const { t } = useI18n()
  const examples = team
    ? ['实现后交给另一位成员复核，修复问题并总结验证结果']
    : workspace === directWorkspace
      ? directExamples
      : projectExamples
  return (
    <div className="example-prompts" role="group" aria-label={t('示例')}>
      {examples.map((text) => (
        <button
          type="button"
          key={text}
          onClick={(event) => {
            const field = event.currentTarget.form?.elements.namedItem('goal')
            if (!(field instanceof HTMLTextAreaElement)) return
            fill(t(text))
            field.focus()
          }}
        >
          {t(text)}
        </button>
      ))}
    </div>
  )
}

const promptHint = (choice: ExecutorChoice, t: (text: string) => string) => {
  if (choice.team) return t('描述目标，由「N」的负责人安排协作').replace('N', choice.team.name)
  if (choice.role) return t('描述要交给「N」做的事').replace('N', choice.role.name)
  return t('这次想让 N 做什么？').replace('N', cliDisplayName[choice.cli])
}

const Prompt = ({
  value,
  change,
  choice,
  busy,
}: {
  value: string
  change: (goal: string) => void
  choice: ExecutorChoice
  busy: boolean
}) => {
  const { t } = useI18n()
  return (
    <textarea
      name="goal"
      aria-label={t('任务目标')}
      placeholder={promptHint(choice, t)}
      rows={3}
      maxLength={20000}
      disabled={busy}
      value={value}
      onChange={(event) => change(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.currentTarget.form?.requestSubmit()
      }}
      required
    />
  )
}

type ConversationContext = Pick<Context, 'state' | 'workspace' | 'actions'> &
  Pick<ReturnType<typeof useConversation>, 'choice' | 'history' | 'change' | 'move'> & {
    project: ReturnType<typeof workspaceProject>
  }
const NewContext = ({
  state,
  workspace,
  move,
  project,
  choice,
  history,
  change,
  actions,
}: ConversationContext) => (
  <div className="new-conversation-context">
    <ConversationWorkspace
      state={state}
      value={workspace}
      select={move}
      writable={choice.writable}
      disabled={actions.busy}
    />
    <HistorySessionPicker
      project={project}
      choice={choice}
      value={history}
      change={(value) => change({ history: value })}
      disabled={actions.busy}
    />
  </div>
)

const NativeOptIn = ({ disabled, claude }: { disabled: boolean; claude: boolean }) => {
  const { t } = useI18n()
  return (
    <>
      <label className="native-opt">
        <input type="checkbox" name="nativeApproval" disabled={disabled} />
        <span>
          {t('接收 CLI 原生权限请求（试用）')}
          <small>
            {t('仅本对话执行者或团队负责人。需在桌面答复，未询问的操作仍遵循 CLI 自身规则。')}
            {t('可接收 Claude Code 和 Codex 发来的提问。Codex 普通模式可能未开启提问。')}
          </small>
        </span>
      </label>
      {claude && (
        <label className="native-opt">
          <input type="checkbox" name="claudeTools" disabled={disabled} />
          <span>
            {t('Claude 自由回复与宿主工具（试用）')}
            <small>
              {t(
                '本对话使用 Claude 时，通过工具提交业务请求。工具不可用时不会从回复文字生成审批。',
              )}
            </small>
          </span>
        </label>
      )}
    </>
  )
}

const Suggestions = ({
  draft,
  choice,
  workspace,
  change,
}: Pick<ReturnType<typeof useConversation>, 'draft' | 'choice' | 'change'> & {
  workspace: string
}) => (
  <>
    {!draft.goal && (
      <ExamplePrompts
        team={Boolean(choice.team)}
        workspace={workspace}
        fill={(goal) => change({ goal })}
      />
    )}
  </>
)
