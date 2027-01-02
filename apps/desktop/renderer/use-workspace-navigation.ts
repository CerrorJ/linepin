import { useState } from 'react'
import type { NavigationId, TaskEntry } from './navigation'

/** UI入口只携带确切项目或对话；内核仍持有业务归属和状态。 */
export const useWorkspaceNavigation = () => {
  const [page, setPage] = useState<NavigationId>('projects')
  const [entry, setEntry] = useState<TaskEntry>({ taskId: '', projectId: '', visit: 0 })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [draftProjectId, setDraftProjectId] = useState('')
  const [taskContext, setTaskContext] = useState({ projectId: '', taskId: '' })
  const enter = (next: NavigationId, projectId = '', taskId = '') => {
    setSettingsOpen(false)
    setDraftProjectId('')
    setTaskContext({ projectId, taskId })
    setEntry((current) => ({ projectId, taskId, visit: current.visit + 1 }))
    setPage(next)
  }
  const navigate = (next: NavigationId) => {
    if (next === 'settings') setSettingsOpen(true)
    else enter(next)
  }
  const openTask = (id: string) => enter('projects', '', id)
  /** 定位到对话中的某次执行；对话已打开时不重新进入，避免丢掉输入框里未发送的内容。 */
  const openTaskRun = (id: string, runId: string) => {
    if (page === 'projects' && taskContext.taskId === id) {
      setSettingsOpen(false)
      setDraftProjectId('')
    } else openTask(id)
    setEntry((current) => ({ ...current, focus: { runId } }))
  }
  const openTaskCreate = (projectId: string) => {
    setSettingsOpen(false)
    setDraftProjectId((current) => current || projectId)
  }
  const finishTaskCreate = (id: string) => enter('projects', draftProjectId, id)
  return {
    page,
    entry,
    taskContext,
    setTaskContext,
    draftProjectId,
    navigate,
    settingsOpen,
    closeSettings: () => setSettingsOpen(false),
    openTask,
    openTaskRun,
    openTaskCreate,
    closeTaskCreate: () => setDraftProjectId(''),
    finishTaskCreate,
    // 项目没有单独的列表页：打开项目即开始该项目的新对话，切换后恢复该项目自己的草稿。
    openProject: (projectId: string) => {
      setSettingsOpen(false)
      setDraftProjectId(projectId)
    },
  }
}
