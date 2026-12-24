import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { ProjectSettings } from './project-settings'
import { latestVersions } from './object-versions'
import { Menu, type MenuItem } from './menu'
import { projectLabel } from './direct-workspace'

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
  const configure: MenuItem = {
    label: t('项目设置'),
    icon: 'settings',
    select: () => setSettings(true),
  }
  return (
    <div className="sidebar-project-menu">
      <Menu
        label={`${t('项目操作')} · ${projectLabel(project, t)}`}
        items={[
          // 默认工作目录由内核管理，没有可以设置的内容。
          ...(project.isDefault ? [] : [configure]),
          { label: t('在文件夹中打开'), icon: 'folder', select: openFolder },
        ]}
      />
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
