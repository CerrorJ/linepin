import { useId, useState } from 'react'
import type { Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { conversationFlow } from './conversation-flow'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { SidebarFlow } from './sidebar-flow'
import { SidebarTaskDelete } from './sidebar-task-delete'
import { sidebarStateLabels, type SidebarTaskState } from './sidebar-task-state'
import type { WorkspaceActions } from './use-workspace'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

interface ConversationContext {
  task: Task
  snapshot: WorkspaceSnapshot
  states: Map<string, SidebarTaskState>
  actions: WorkspaceActions
  routing: ReturnType<typeof useWorkspaceNavigation>
  activeTask: string
}

/** 侧栏的一条对话；发生过交接时可以展开，查看每一段和每位成员各自的内容。 */
export const SidebarConversation = (context: ConversationContext) => {
  const { task, snapshot, activeTask } = context
  const id = useId()
  const [chosen, setChosen] = useState<boolean>()
  const flow = conversationFlow(snapshot, task.id)
  const inside = snapshot.tasks.some(
    (item) => item.id === activeTask && item.parentTaskId === task.id,
  )
  // 平时收起；从别处打开某位成员的子任务时展开，用户自己的选择始终优先。
  const expanded = Boolean(flow) && (chosen ?? inside)
  return (
    <>
      <div className="sidebar-task-row">
        <ConversationLink {...context} active={task.id === activeTask || (inside && !expanded)} />
        {flow && (
          <FlowToggle
            title={task.title}
            expanded={expanded}
            controls={id}
            toggle={() => setChosen(!expanded)}
          />
        )}
        {!task.parentTaskId && <SidebarTaskDelete task={task} actions={context.actions} />}
      </div>
      {flow && expanded && <SidebarFlow {...context} id={id} flow={flow} />}
    </>
  )
}

const ConversationLink = ({
  task,
  states,
  routing,
  active,
}: ConversationContext & { active: boolean }) => {
  const { t } = useI18n()
  const state = states.get(task.id) ?? 'idle'
  const label = t(sidebarStateLabels[state])
  return (
    <button
      type="button"
      className="nav-item sidebar-project-task"
      data-sidebar-task-id={task.id}
      data-state={state}
      aria-current={active ? 'page' : undefined}
      aria-description={label}
      onClick={() => routing.openTask(task.id)}
      title={`${task.title} · ${label}`}
    >
      <i className="sidebar-state-dot" data-state={state} aria-hidden="true" />
      <span>{task.title}</span>
    </button>
  )
}

const FlowToggle = ({
  title,
  expanded,
  controls,
  toggle,
}: {
  title: string
  expanded: boolean
  controls: string
  toggle: () => void
}) => {
  const { t } = useI18n()
  return (
    <button
      type="button"
      className="icon-button sidebar-flow-toggle"
      aria-label={`${t('交接流程')} · ${title}`}
      title={t(expanded ? '收起交接流程' : '展开交接流程')}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      onClick={toggle}
    >
      <Icon name={expanded ? 'chevronDown' : 'chevronRight'} size={14} />
    </button>
  )
}
