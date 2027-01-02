import type { Run, Task, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { CliGlyph } from './cli-glyph'
import type { ConversationFlow, FlowSegment } from './conversation-flow'
import { cliDisplayName } from './default-executors'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { sidebarStateLabels, type SidebarTaskState } from './sidebar-task-state'
import type { TeamStep } from './team-progress'
import type { useWorkspaceNavigation } from './use-workspace-navigation'
import './sidebar-flow.css'

interface FlowContext {
  id: string
  task: Task
  flow: ConversationFlow
  snapshot: WorkspaceSnapshot
  states: Map<string, SidebarTaskState>
  routing: ReturnType<typeof useWorkspaceNavigation>
  activeTask: string
}

/** 对话下方的交接流程：第一层是各段执行，第二层是这一段派给成员的子任务。 */
export const SidebarFlow = (context: FlowContext) => {
  const { t } = useI18n()
  const { id, flow } = context
  return (
    <ul className="sidebar-flow" id={id} aria-label={t('交接流程')}>
      {flow.segments.map((segment) => (
        <li key={segment.first.id}>
          <SegmentLink {...context} segment={segment} />
          {segment.steps.length > 0 && (
            <ul>
              <StepItems {...context} steps={segment.steps} />
            </ul>
          )}
        </li>
      ))}
      <StepItems {...context} steps={flow.steps} />
    </ul>
  )
}

/** 点击后打开对话并定位到这一段的开头。 */
const SegmentLink = ({
  task,
  segment,
  routing,
  activeTask,
}: FlowContext & { segment: FlowSegment }) => {
  const { t } = useI18n()
  const { first, last } = segment
  const name = executorName(first)
  const detail = task.collaboration
    ? t('负责人')
    : t('第 N 次执行').replace('N', attemptRange(first, last))
  const focused = activeTask === task.id && routing.entry.focus?.runId === first.id
  return (
    <button
      type="button"
      className="nav-item sidebar-flow-item"
      data-flow-run-id={first.id}
      aria-current={focused ? 'location' : undefined}
      title={`${name} · ${detail}`}
      onClick={() => routing.openTaskRun(task.id, first.id)}
    >
      <CliGlyph cli={first.roleSnapshot.cli} size={12} />
      <span>
        {name} <small>{detail}</small>
      </span>
    </button>
  )
}

const StepItems = ({ steps, ...context }: FlowContext & { steps: TeamStep[] }) =>
  steps.map((step) => (
    <li key={step.task.id}>
      <StepLink {...context} step={step} />
    </li>
  ))

/** 点击后打开这位成员自己的对话，查看派活要求、过程和回复。 */
const StepLink = ({
  step: { task, run },
  snapshot,
  states,
  routing,
  activeTask,
}: FlowContext & { step: TeamStep }) => {
  const { t } = useI18n()
  const state = states.get(task.id) ?? 'idle'
  const label = t(sidebarStateLabels[state])
  const role = latestVersions(snapshot.roles).find((item) => item.id === task.roleId)
  const name = run ? executorName(run) : (role?.name ?? '')
  return (
    <button
      type="button"
      className="nav-item sidebar-flow-item"
      data-sidebar-task-id={task.id}
      aria-current={task.id === activeTask ? 'page' : undefined}
      aria-description={label}
      title={`${name} · ${task.title} · ${label}`}
      onClick={() => routing.openTask(task.id)}
    >
      <i className="sidebar-state-dot" data-state={state} aria-hidden="true" />
      <span>
        {name} <small>{task.title}</small>
      </span>
    </button>
  )
}

/** 内置执行者的名称就是 CLI 名称。 */
const executorName = ({ roleSnapshot }: Run) =>
  roleSnapshot.builtin ? cliDisplayName[roleSnapshot.cli] : roleSnapshot.name

const attemptRange = (first: Run, last: Run) =>
  first.attempt === last.attempt ? String(first.attempt) : `${first.attempt}–${last.attempt}`
