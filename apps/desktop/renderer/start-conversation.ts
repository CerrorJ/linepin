import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { directWorkspace, projectChoice } from './direct-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

/** 新对话沿用当前对话所在的项目；不在项目里时直接开始，不要求先添加项目。 */
export const startConversation = (
  state: WorkspaceSnapshot | undefined,
  routing: ReturnType<typeof useWorkspaceNavigation>,
) => {
  // 已在新对话页时不重复打开，只把焦点放回输入框，入口保持可用而不显得失效。
  if (routing.draftProjectId && !routing.settingsOpen) return focusGoal()
  routing.openTaskCreate(
    routing.draftProjectId ||
      projectChoice(state, routing.taskContext.projectId) ||
      directWorkspace,
  )
}

const focusGoal = () =>
  document.querySelector<HTMLTextAreaElement>('.quick-task-page textarea[name="goal"]')?.focus()
