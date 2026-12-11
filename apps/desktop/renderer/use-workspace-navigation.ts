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
  const openTaskCreate = (projectId: string) => {
    setSettingsOpen(false)
    setDraftProjectId((current) => current || projectId)
  }
  const finishTaskCreate = (id: string) => {
    if (page !== 'projects' || taskContext.projectId !== draftProjectId)
      return enter('projects', draftProjectId, id)
    setDraftProjectId('')
    setEntry((current) => ({ ...current, created: { id, projectId: draftProjectId } }))
  }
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
    openTaskCreate,
    closeTaskCreate: () => setDraftProjectId(''),
    finishTaskCreate,
    openProject: (id: string) => enter('projects', id),
  }
}
