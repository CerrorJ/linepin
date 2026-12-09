import { useState } from 'react'
import type { NavigationId, TaskEntry } from './navigation'

/** 页面入口只携带交互意图；项目筛选和详情选择不修改内核中的任务。 */
export const useWorkspaceNavigation = () => {
  const [page, setPage] = useState<NavigationId>('home')
  const [taskEntry, setTaskEntry] = useState<TaskEntry>({ taskId: '', projectId: '', visit: 0 })
  const [projectId, setProjectId] = useState('')
  const [creationProject, setCreationProject] = useState<string | null>(null)
  const [taskContext, setTaskContext] = useState({ projectId: '', taskId: '' })
  // 显式页面入口重建列表交互；轮询或其他渠道更新不会改变visit或抢走当前详情。
  const enter = (entry: Omit<TaskEntry, 'visit'>, next: NavigationId) => {
    setProjectId('')
    setCreationProject(null)
    setTaskContext({ projectId: entry.projectId, taskId: entry.taskId })
    setTaskEntry((current) => ({ ...entry, visit: current.visit + 1 }))
    setPage(next)
  }
  const navigate = (next: NavigationId) => enter({ taskId: '', projectId: '' }, next)
  const openTask = (taskId: string) => enter({ taskId, projectId: '' }, 'tasks')
  const openTaskCreate = (projectId: string) =>
    setCreationProject((current) => current ?? projectId)
  const closeTaskCreate = () => setCreationProject(null)
  const openPendingTasks = () => enter({ taskId: '', projectId: '', view: 'pending' }, 'tasks')
  const openProjectTasks = (projectId: string) => enter({ taskId: '', projectId }, 'tasks')
  const openProject = (id: string) => {
    enter({ taskId: '', projectId: '' }, 'projects')
    setProjectId(id)
  }
  const projectEntry = { projectId, visit: taskEntry.visit }
  return {
    page,
    taskEntry,
    projectEntry,
    setTaskContext,
    taskContext,
    creationProject,
    navigate,
    openTask,
    openPendingTasks,
    openTaskCreate,
    closeTaskCreate,
    openProjectTasks,
    openProject,
  }
}
