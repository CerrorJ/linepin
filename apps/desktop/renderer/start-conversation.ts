import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { NavigationId } from './navigation'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

/** 新对话默认进入当前项目，否则进入最近创建的项目；没有项目时先去添加项目。 */
export const startConversation = (
  state: WorkspaceSnapshot | undefined,
  routing: ReturnType<typeof useWorkspaceNavigation>,
  navigate: (page: NavigationId) => void,
) => {
  // 已在新对话页时不重复打开，只把焦点放回输入框，入口保持可用而不显得失效。
  if (routing.draftProjectId && !routing.settingsOpen) return focusGoal()
  const target = routing.draftProjectId || routing.taskContext.projectId || latestProjectId(state)
  if (target) routing.openTaskCreate(target)
  else navigate('projects')
}

const focusGoal = () =>
  document.querySelector<HTMLTextAreaElement>('.quick-task-page textarea[name="goal"]')?.focus()

const latestProjectId = (state: WorkspaceSnapshot | undefined) =>
  [...(state?.projects ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.id ?? ''
