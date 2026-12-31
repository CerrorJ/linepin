import type {
  HumanRequest,
  Project,
  Run,
  Task,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { latestTaskRun } from './task-display'
import { runDelivery } from './task-run-history'
import { taskGroups } from './task-views'

interface ItemBase {
  key: string
  task: Task
  run: Run | undefined
  project: Project | undefined
}
export type AttentionItem =
  (ItemBase & { kind: 'request'; request: HumanRequest }) | (ItemBase & { kind: 'task' })

/**
 * 需要所有者处理的事项：先列会卡住执行的提问与审批，再列待验收和未成功的执行。
 * 判定沿用 taskGroups，与侧栏圆点和数量角标口径一致。
 */
export const attentionItems = (state: WorkspaceSnapshot): AttentionItem[] => {
  const requests = requestItems(state, (request) => request.status === 'pending')
  const waiting = new Set(requests.map((item) => item.task.id))
  const tasks = taskGroups(state)
    .pending.filter((task) => !waiting.has(task.id))
    .reverse()
    .map((task) => ({
      kind: 'task' as const,
      key: task.id,
      task,
      run: latestTaskRun(state.runs, task.id),
      project: taskProject(state, task),
    }))
  return [...requests, ...tasks]
}

export const resolvedItems = (state: WorkspaceSnapshot): AttentionItem[] =>
  requestItems(state, (request) => request.status !== 'pending')

const requestItems = (state: WorkspaceSnapshot, matches: (request: HumanRequest) => boolean) =>
  [...state.humanRequests].reverse().flatMap((request) => {
    const task = state.tasks.find((item) => item.id === request.taskId)
    if (!task || !matches(request)) return []
    const run = state.runs.find((item) => item.id === request.runId)
    const project = taskProject(state, task)
    return [{ kind: 'request' as const, key: request.id, task, run, project, request }]
  })

const taskProject = (state: WorkspaceSnapshot, task: Task) =>
  state.projects.find((item) => item.id === task.projectId)

/** 工作总览不改变待处理角标。已完成但未合并是可选动作，不强迫用户合并。 */
export const overviewItems = (
  state: WorkspaceSnapshot,
  view: 'running' | 'merge',
): AttentionItem[] => {
  const groups = taskGroups(state)
  const list = view === 'running' ? groups.running : groups.done
  return list
    .filter((task) => !task.parentTaskId)
    .flatMap((task) => {
      const run = latestTaskRun(state.runs, task.id)
      if (view === 'merge') {
        const delivery = run && runDelivery(state, run.id)
        if (!delivery?.diff.trim() || task.integration?.deliveryId === delivery.id) return []
      }
      return [{ kind: 'task' as const, key: task.id, task, run, project: taskProject(state, task) }]
    })
    .reverse()
}
