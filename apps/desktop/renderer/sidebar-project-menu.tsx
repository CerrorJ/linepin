import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { ProjectSettings } from './project-settings'
import { latestVersions } from './object-versions'

/**
 * 项目的“⋯”菜单：项目设置、在文件夹中打开。打开文件夹只传项目 ID，
 * 路径由主进程向内核查询，渲染层不能指定任意目录。
 */
export const SidebarProjectMenu = ({
  project,
  actions,
}: {
  project: Project
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const menu = useProjectMenu(project.id)
  const label = `${t('项目操作')} · ${project.name}`
  return (
    <div className="sidebar-project-menu" ref={menu.root}>
      <button
        type="button"
        className="sidebar-project-more"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        onClick={menu.toggle}
      >
        <MoreMark />
      </button>
      {menu.open && (
        <MenuItems label={label} settings={menu.showSettings} openFolder={menu.openFolder} />
      )}
      {menu.failed && (
        <p className="sidebar-menu-error" role="alert">
          {t('无法打开项目文件夹')}
        </p>
      )}
      {/* 对话框挂到 body：避免继承侧栏的排版样式（窄标题、按钮对齐等）。 */}
      {menu.settings &&
        actions.state &&
        createPortal(
          <ProjectSettings
            project={project}
            teams={latestVersions(actions.state.teams)}
            actions={actions}
            autoOpen
            onClosed={menu.closeSettings}
          />,
          document.body,
        )}
    </div>
  )
}

const useProjectMenu = (projectId: string) => {
  const [open, setOpen] = useState(false)
  const [settings, setSettings] = useState(false)
  const [failed, setFailed] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const root = useDismiss(open, close)
  return {
    root,
    open,
    settings,
    failed,
    toggle: () => setOpen((value) => !value),
    showSettings: () => {
      setOpen(false)
      setSettings(true)
    },
    closeSettings: () => {
      setSettings(false)
      root.current?.querySelector<HTMLButtonElement>('.sidebar-project-more')?.focus()
    },
    openFolder: () => {
      setOpen(false)
      setFailed(false)
      window.weftpilot!.workflow.openProjectFolder({ projectId }).catch(() => setFailed(true))
    },
  }
}

const MenuItems = ({
  label,
  settings,
  openFolder,
}: {
  label: string
  settings: () => void
  openFolder: () => void
}) => {
  const { t } = useI18n()
  return (
    <div className="sidebar-menu-popover" role="menu" aria-label={label}>
      <button type="button" role="menuitem" onClick={settings}>
        {t('项目设置')}
      </button>
      <button type="button" role="menuitem" onClick={openFolder}>
        {t('在文件夹中打开')}
      </button>
    </div>
  )
}

/** 点击菜单外或按 Esc 关闭；Esc 后焦点回到“⋯”按钮。 */
const useDismiss = (open: boolean, close: () => void) => {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const pointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close()
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      close()
      root.current?.querySelector<HTMLButtonElement>('.sidebar-project-more')?.focus()
    }
    document.addEventListener('pointerdown', pointer)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', pointer)
      document.removeEventListener('keydown', key)
    }
  }, [open, close])
  return root
}

const MoreMark = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.6" />
    <circle cx="12" cy="12" r="1.6" />
    <circle cx="19" cy="12" r="1.6" />
  </svg>
)
