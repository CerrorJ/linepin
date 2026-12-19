import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { ProjectSettings } from './project-settings'
import { latestVersions } from './object-versions'
import { SidebarMenu } from './sidebar-menu'

export const SidebarProjectMenu = ({
  project,
  actions,
}: {
  project: Project
  actions: WorkspaceActions
}) => {
  const { t } = useI18n()
  const [settings, setSettings] = useState(false)
  const [failed, setFailed] = useState(false)
  // 路径由主进程按项目 ID 向内核查询，渲染层不能指定目录。
  const openFolder = () => {
    setFailed(false)
    window
      .weftpilot!.workflow.openProjectFolder({ projectId: project.id })
      .catch(() => setFailed(true))
  }
  return (
    <div className="sidebar-project-menu">
      <SidebarMenu label={`${t('项目操作')} · ${project.name}`}>
        {(close) => (
          <ProjectMenuActions
            close={close}
            settings={() => setSettings(true)}
            folder={openFolder}
          />
        )}
      </SidebarMenu>
      {failed && (
        <p className="sidebar-menu-error" role="alert">
          {t('无法打开项目文件夹')}
        </p>
      )}
      {settings &&
        actions.state &&
        createPortal(
          <ProjectSettings
            project={project}
            teams={latestVersions(actions.state.teams)}
            actions={actions}
            autoOpen
            onClosed={() => setSettings(false)}
          />,
          document.body,
        )}
    </div>
  )
}

const ProjectMenuActions = ({
  close,
  settings,
  folder,
}: {
  close: () => void
  settings: () => void
  folder: () => void
}) => {
  const { t } = useI18n()
  return (
    <>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          close()
          settings()
        }}
      >
        {t('项目设置')}
      </button>
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          close()
          folder()
        }}
      >
        {t('在文件夹中打开')}
      </button>
    </>
  )
}
