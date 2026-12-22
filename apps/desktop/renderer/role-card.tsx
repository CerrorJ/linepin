import { useState } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { RoleAvatar } from './avatar'
import { cliNames } from './cli-identity'
import { Menu } from './menu'
import { useI18n } from './preferences'
import { RoleManagement } from './role-management'
import { RoleCopy } from './role-copy'
import { RoleArchive, RoleChannel } from './role-card-extras'
import { RoleStatus } from './role-status'
import { roleCardSkills, roleHasActiveTrial } from './role-card-view'

interface Context {
  role: RoleVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  edit: () => void
  copied: (id: string) => void
}

/** 成员行：点名称编辑；复制、试运行、飞书和删除是低频动作，收在“⋯”里。 */
export const RoleCard = (context: Context) => {
  const { t } = useI18n()
  const { role, state, edit } = context
  const [panel, setPanel] = useState<Panel>()
  return (
    <article
      className="role-card"
      data-role-id={role.id}
      data-role-version={role.version}
      aria-label={role.name}
    >
      <button
        type="button"
        className="surface-button role-card-main"
        onClick={edit}
        aria-label={`${t('编辑角色配置')} · ${role.name}`}
      >
        <RoleAvatar role={role} />
        <strong>{role.name}</strong>
        <span className="role-card-description">{role.responsibility}</span>
      </button>
      <RoleRuntime role={role} state={state} />
      <RoleStatus role={role} state={state} />
      <Menu
        label={`${t('成员操作')} · ${role.name}`}
        items={[
          { label: t('编辑'), icon: 'edit', select: edit },
          { label: t('试运行与启停'), icon: 'refresh', select: () => setPanel('management') },
          { label: t('复制配置'), icon: 'copy', select: () => setPanel('copy') },
          { label: t('飞书连接'), icon: 'spark', select: () => setPanel('channel') },
          { label: t('删除'), icon: 'trash', danger: true, select: () => setPanel('archive') },
        ]}
      />
      <RolePanels {...context} panel={panel} show={setPanel} />
    </article>
  )
}

type Panel = 'management' | 'copy' | 'channel' | 'archive' | undefined

const RolePanels = ({
  role,
  state,
  actions,
  copied,
  panel,
  show,
}: Context & { panel: Panel; show: (panel: Panel) => void }) => {
  const { t } = useI18n()
  const close = () => show(undefined)
  return (
    <>
      {roleHasActiveTrial(state, role.id) && (
        <p className="role-card-note">{t('有尚未结束的试运行，请在运行设置中核对。')}</p>
      )}
      <RoleChannel
        role={role}
        state={state}
        open={panel === 'channel'}
        toggle={() => show(panel === 'channel' ? undefined : 'channel')}
      />
      {panel === 'archive' && (
        <RoleArchive role={role} state={state} actions={actions} cancel={close} />
      )}
      {panel === 'management' && (
        <RoleManagement role={role} state={state} actions={actions} closed={close} />
      )}
      {panel === 'copy' && (
        <RoleCopy role={role} actions={actions} copied={copied} closed={close} />
      )}
    </>
  )
}

const RoleRuntime = ({ role, state }: Pick<Context, 'role' | 'state'>) => {
  const { t } = useI18n()
  const model = role.modelProfileSnapshot?.name || role.model || t('CLI 默认模型')
  const skills = roleCardSkills(state, role)
  const missing = skills.filter((skill) => !skill.available)
  return (
    <div className="role-card-runtime">
      <span>
        {cliNames[role.cli]} · {model}
      </span>
      <small>
        {t(role.permission === 'read-only' ? '只读分析' : '允许修改项目文件')}
        {skills.length > 0 && (
          <span title={skills.map((skill) => skill.name).join('、')}>
            {' · '}
            {t('N 项技能').replace('N', String(skills.length))}
          </span>
        )}
        {missing.length > 0 && (
          <span className="error">
            {' · '}
            {missing.map((skill) => skill.name).join('、')} {t('不可用')}
          </span>
        )}
      </small>
    </div>
  )
}
