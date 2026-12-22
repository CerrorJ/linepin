import { useState } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { CommandPalette } from './command-palette'
import type { NavigationId } from './navigation'
import { useI18n } from './preferences'
import { startConversation } from './start-conversation'
import { useShortcuts } from './use-shortcuts'
import type { useWorkspaceNavigation } from './use-workspace-navigation'

/** 命令面板与全局快捷键共用同一组跳转，侧栏按钮也走这里，避免三处各自实现。 */
export const usePalette = (
  state: WorkspaceSnapshot | undefined,
  routing: ReturnType<typeof useWorkspaceNavigation>,
  navigate: (page: NavigationId) => void,
) => {
  const { setTheme } = useI18n()
  const [open, setOpen] = useState(false)
  const create = () => startConversation(state, routing, navigate)
  const show = () => setOpen(true)
  useShortcuts({ create, palette: show, settings: () => navigate('settings') })
  const targets = {
    create,
    navigate,
    openTask: routing.openTask,
    openProject: routing.openProject,
    toggleTheme: () =>
      setTheme(matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark'),
  }
  return {
    show,
    element: open && (
      <CommandPalette state={state} targets={targets} close={() => setOpen(false)} />
    ),
  }
}
