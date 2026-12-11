import { useEffect, useState } from 'react'
import type { TaskView } from './task-views'
import type { TaskLayout } from './task-layout-toggle'

interface BrowserState {
  view: TaskView
  search: string
  selected: string
  layout: TaskLayout
}
const openedCreation = (state: BrowserState, id: string): BrowserState => ({
  ...state,
  view: 'all',
  search: '',
  selected: id,
})

/** 对话从确切回执打开；后台更新只刷新列表。 */
export const useTaskBrowser = (initialTaskId: string, createdTaskId: string | undefined) => {
  const [state, setState] = useState<BrowserState>({
    view: 'all',
    search: '',
    selected: initialTaskId,
    layout: 'list',
  })
  useEffect(() => {
    if (createdTaskId) setState((current) => openedCreation(current, createdTaskId))
  }, [createdTaskId])
  return {
    ...state,
    setView: (view: TaskView) => setState((current) => ({ ...current, view })),
    setSearch: (search: string) => setState((current) => ({ ...current, search })),
    setLayout: (layout: TaskLayout) => setState((current) => ({ ...current, layout })),
    selectTask: (selected: string) => setState((current) => ({ ...current, selected })),
    created: (id: string) => setState((current) => openedCreation(current, id)),
  }
}
export type TaskBrowser = ReturnType<typeof useTaskBrowser>
