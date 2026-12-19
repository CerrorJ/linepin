import { useState, type FormEvent } from 'react'
import type { Project, RoleVersion, TeamVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { submitTask, TaskRoleSelect } from './task-create'
import { useLaunchRequests } from './launch-requests'
import { latestVersions } from './object-versions'
import { executorGroups } from './executor-groups'
import { TeamTaskCreate } from './team-task-create'
import type { DraftStore } from './conversation-drafts'
import { ExecutionScope } from './execution-scope'

interface Context {
  project: Project
  roles: RoleVersion[]
  actions: WorkspaceActions
  saved: (id: string) => void
  drafts: DraftStore
}

const useConversation = ({ project, roles, actions, saved, drafts }: Context) => {
  const [plan, setPlan] = useState<TeamVersion>()
  const launches = useLaunchRequests()
  const teams = latestVersions(actions.state?.teams ?? [])
  const draft = drafts.read(project.id)
  teams.sort(
    (a, b) => Number(b.id === project.defaultTeamId) - Number(a.id === project.defaultTeamId),
  )
  const team = teams.find((item) => 'team:' + item.id === draft.executor)
  const role = draft.executor
    ? roles.find((item) => item.id === draft.executor)
    : executorGroups(roles)[0]?.roles[0]
  const choice = team ? draft.executor : (role?.id ?? '')
  const change = (goal: string, executor = choice) => drafts.write(project.id, { goal, executor })
  const finish = (id: string) => {
    change('', '')
    saved(id)
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (actions.busy) return
    if (team) return setPlan(team)
    // 纯空白目标也交给统一校验，保留草稿并显示可聚焦的错误提示。
    if (!role) return
    submitTask(event, { actions, projectId: project.id }, (id) => {
      launches.request(id)
      finish(id)
    })
  }
  return { plan, setPlan, teams, team, choice, change, goal: draft.goal, finish, submit }
}

export const NewConversationForm = (props: Context) => {
  const { project, roles, actions } = props
  const { t } = useI18n()
  const input = useConversation(props)
  return (
    <>
      <form className="new-conversation-composer" onSubmit={input.submit}>
        <div className="new-conversation-box">
          <Prompt input={input} busy={actions.busy} />
          <div className="new-conversation-actions">
            <TaskRoleSelect
              roles={roles}
              teams={input.teams}
              choice={input.choice}
              select={(choice) => input.change(input.goal, choice)}
            />
            <button type="submit" className="primary" disabled={actions.busy || !input.choice}>
              {t(input.team ? '预览分工' : '发送')}
            </button>
          </div>
        </div>
        <ExecutionScope
          project={project}
          roles={
            input.team
              ? roles.filter((item) => input.team?.roleIds.includes(item.id))
              : roles.filter((item) => item.id === input.choice)
          }
        />
        {!input.goal && <ExamplePrompts fill={(value) => input.change(value)} />}
      </form>
      {input.plan && actions.state && (
        <TeamTaskCreate
          state={actions.state}
          project={project}
          actions={actions}
          teamId={input.plan.id}
          goal={input.goal.trim()}
          onCreated={input.finish}
          onClosed={() => input.setPlan(undefined)}
        />
      )}
    </>
  )
}
const examples = [
  '阅读这个项目，说明它的结构和主要模块',
  '找出并修复一个失败的测试',
  '为最近改动补充单元测试',
] as const

/** 示例只填入输入框，不自动发送；用户确认后再执行。 */
const ExamplePrompts = ({ fill }: { fill: (value: string) => void }) => {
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

const Prompt = ({ input, busy }: { input: ReturnType<typeof useConversation>; busy: boolean }) => {
  const { t } = useI18n()
  return (
    <textarea
      name="goal"
      aria-label={t('任务目标')}
      placeholder={t('这次想做什么？')}
      rows={3}
      maxLength={20000}
      disabled={busy}
      value={input.goal}
      onChange={(event) => input.change(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
        event.preventDefault()
        event.currentTarget.form?.requestSubmit()
      }}
      required={!input.team}
    />
  )
}
