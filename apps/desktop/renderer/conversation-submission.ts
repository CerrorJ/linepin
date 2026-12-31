import type { Attachment, BusinessCommand, Project } from '@linepin/agent-team-kernel/protocol'
import { taskEngine, type ExecutorChoice } from './executor-choice'
import type { HistoryChoice } from './history-session'
import type { WorkspaceActions } from './use-workspace'

interface ConversationInput {
  project: Pick<Project, 'id' | 'version'>
  choice: ExecutorChoice
  title: string
  goal: string
  acceptanceCriteria: string
  guidance?: string
  history?: Pick<HistoryChoice, 'id' | 'title'> | undefined
  nativeApproval?: boolean
  claudeTools?: boolean
  attachments?: Attachment[]
}

/**
 * 一次对话就是一个任务：标题取首行、验收条件沿用首条消息，不再关联需求版本
 * （2026-12-16 用户确认“需求就是任务”）。选择团队时由负责人自主安排，不预先拆分步骤。
 */
export const startConversation = async (
  actions: WorkspaceActions,
  input: ConversationInput,
): Promise<string | undefined> => {
  const command = await conversationCommand(actions, input)
  const receipt = command && (await actions.execute(command))
  return receipt?.id
}

const conversationCommand = async (
  actions: WorkspaceActions,
  input: ConversationInput,
): Promise<BusinessCommand | undefined> => {
  const { project, choice, title, goal, acceptanceCriteria, guidance, history } = input
  const attachments = input.attachments ?? []
  const shared = {
    projectId: project.id,
    title,
    goal,
    acceptanceCriteria,
    engine: conversationEngine(input),
    requirementRef: null,
    ...(history ? { historySession: { id: history.id, title: history.title } } : {}),
    ...(attachments.length ? { attachmentIds: attachments.map((item) => item.id) } : {}),
  }
  if (choice.team)
    return {
      type: 'team.createTask',
      teamId: choice.team.id,
      expectedTeamVersion: choice.team.version,
      expectedProjectVersion: project.version,
      ...shared,
      ...(guidance?.trim() ? { guidance: guidance.trim() } : {}),
    }
  const roleId = choice.role?.id ?? (await builtinRole(actions, choice.cli))
  return roleId ? { type: 'task.create', roleId, ...shared } : undefined
}

/** 不指定角色时使用该 CLI 的内置角色；首次使用由内核核对本机 CLI 后创建。 */
export const builtinRole = async (
  actions: WorkspaceActions,
  cli: ExecutorChoice['cli'],
): Promise<string | undefined> => {
  const existing = actions.state?.roles.find((role) => role.builtin === cli)
  if (existing) return existing.id
  return (await actions.execute({ type: 'role.ensureBuiltin', cli }))?.id
}

export const suggestedTitle = (goal: string) =>
  Array.from(goal.split(/\r?\n/, 1)[0] ?? '')
    .slice(0, 60)
    .join('')

const conversationEngine = ({ nativeApproval, claudeTools, choice }: ConversationInput) => ({
  ...taskEngine(choice),
  ...(claudeTools && choice.cli === 'claude' ? { claudeTools: true as const } : {}),
  ...(nativeApproval ? { nativeApproval: true as const } : {}),
})
