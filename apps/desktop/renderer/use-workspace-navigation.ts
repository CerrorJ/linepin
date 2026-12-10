import { useState } from 'react'
import type { NavigationId, TaskEntry } from './navigation'

export interface TaskCreation {
  projectId: string
  locked: boolean
}

/** 页面入口只携带交互意图；项目筛选和详情选择不修改内核中的任务。 */
export const useWorkspaceNavigation = () => {
  const [page, setPage] = useState<NavigationId>('tasks')
  const [taskEntry, setTaskEntry] = useState<TaskEntry>({ taskId: '', projectId: '', visit: 0 })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [taskCreation, setTaskCreation] = useState<TaskCreation | null>(null)
  const [taskContext, setTaskContext] = useState({ projectId: '', taskId: '' })
  // 显式页面入口重建列表交互；轮询或其他渠道更新不会改变visit或抢走当前详情。
  const enter = (entry: Omit<TaskEntry, 'visit'>, next: NavigationId) => {
    setSettingsOpen(false)
    setTaskCreation(null)
    setTaskContext({ projectId: entry.projectId, taskId: entry.taskId })
    setTaskEntry((current) => ({ ...entry, visit: current.visit + 1 }))
    setPage(next)
  }
  const navigate = (next: NavigationId) => {
    if (next === 'settings') setSettingsOpen(true)
    else enter({ taskId: '', projectId: '' }, next)
  }
  const closeSettings = () => setSettingsOpen(false)
  const openTask = (taskId: string) => enter({ taskId, projectId: '' }, 'tasks')
  const openTaskCreate = (source: TaskCreation) => {
    setSettingsOpen(false)
    setTaskCreation((current) => current ?? source)
  }
  const finishTaskCreate = (createdTaskId: string) => {
    const projectId = taskCreation?.locked ? taskCreation.projectId : ''
    if (page !== 'tasks') return enter({ taskId: createdTaskId, projectId }, 'tasks')
    setTaskCreation(null)
    setTaskEntry((current) => ({ ...current, createdTaskId }))
  }
  const openProjectTasks = (projectId: string) => enter({ taskId: '', projectId }, 'tasks')
  const openProject = (projectId: string) => enter({ taskId: '', projectId }, 'projects')
  const projectEntry = { projectId: taskEntry.projectId, visit: taskEntry.visit }
  return {
    page,
    taskEntry,
    projectEntry,
    setTaskContext,
    taskContext,
    taskCreation,
    navigate,
    settingsOpen,
    closeSettings,
    openTask,
    openTaskCreate,
    closeTaskCreate: () => setTaskCreation(null),
    finishTaskCreate,
    openProjectTasks,
    openProject,
  }
}
