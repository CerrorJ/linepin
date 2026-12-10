import { useLayoutEffect, useRef, useState } from 'react'
import type { Project } from '@weftpilot/agent-team-kernel/protocol'

/** 仅本窗口创建的项目会自动打开；轮询及其他渠道变更不改变选择。 */
export const useProjectCatalogSelection = (projects: Project[], initialProjectId = '') => {
  const root = useRef<HTMLDivElement>(null)
  const [selected, selectProject] = useState(initialProjectId)
  const [initialTab, setInitialTab] = useState<'overview' | 'tasks'>(
    initialProjectId ? 'tasks' : 'overview',
  )
  const select = (id: string) => {
    setInitialTab('overview')
    selectProject(id)
  }
  const created = (id: string) => {
    setInitialTab('tasks')
    selectProject(id)
  }
  const [focusTarget, setFocusTarget] = useState('')
  useLayoutEffect(() => {
    if (selected || !focusTarget || !projects.some((item) => item.id === focusTarget)) return
    const card = root.current?.querySelector<HTMLButtonElement>(
      `[data-project-id="${focusTarget}"] button`,
    )
    if (!card) return
    card.scrollIntoView({ block: 'nearest' })
    card.focus()
    setFocusTarget('')
  }, [focusTarget, projects, selected])
  const back = () => {
    // 列表提交挂载后、绘制前还焦，不把一次RAF当作React已经完成提交。
    setFocusTarget(selected)
    select('')
  }
  return { root, selected, select, created, back, initialTab }
}
