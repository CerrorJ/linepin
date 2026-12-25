import { useState } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { roleDisabled } from './active-roles'
import { RoleAvatar } from './avatar'
import { cliNames } from './cli-identity'
import { Menu, type MenuItem } from './menu'
import { useI18n } from './preferences'
import { RoleCopy } from './role-copy'
import { RoleArchive, RoleChannel } from './role-card-extras'
import { RoleStatus } from './role-status'
import { RoleTrialHistory } from './role-trial-history'
import {
  roleCardSkills,
  roleHasUnresolvedTrial,
  roleReadinessVersion,
  roleTrials,
} from './role-card-view'

interface Context {
  role: RoleVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  edit: () => void
  copied: (id: string) => void
}

type Panel = 'trials' | 'copy' | 'channel' | 'archive' | undefined

/** 角色行：点名称编辑；启停、复制、飞书和删除是低频动作，收在“⋯”里。 */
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
      <Menu label={`${t('角色操作')} · ${role.name}`} items={useRoleMenu(context, setPanel)} />
      <RolePanels {...context} panel={panel} show={setPanel} />
    </article>
  )
}

/** 停用只阻止新的执行，已经开始的执行不受影响；配置和历史都保留，可随时恢复。 */
const useRoleMenu = (
  { role, state, actions, edit }: Context,
  show: (panel: Panel) => void,
): MenuItem[] => {
  const { t } = useI18n()
  const disabled = roleDisabled(state, role)
  const toggle = () =>
    void actions.execute({
      type: 'role.setEnabled',
      roleId: role.id,
      expectedRoleVersion: role.version,
      expectedReadinessVersion: roleReadinessVersion(state, role),
      enabled: disabled,
    })
  return [
    { label: t('编辑'), icon: 'edit', select: edit },
    { label: t(disabled ? '恢复使用' : '停用'), icon: disabled ? 'check' : 'stop', select: toggle },
    { label: t('复制配置'), icon: 'copy', select: () => show('copy') },
    { label: t('飞书连接'), icon: 'spark', select: () => show('channel') },
    ...(roleTrials(state, role.id).length
      ? [{ label: t('历史试运行'), icon: 'clock' as const, select: () => show('trials') }]
      : []),
    { label: t('删除'), icon: 'trash', danger: true, select: () => show('archive') },
  ]
}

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
      {roleHasUnresolvedTrial(state, role.id) && (
        <p className="role-card-note">{t('有状态未知的旧试运行，请在“历史试运行”中核对。')}</p>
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
      {panel === 'trials' && (
        <RoleTrialHistory role={role} state={state} actions={actions} closed={close} />
      )}
      {panel === 'copy' && (
        <RoleCopy role={role} actions={actions} copied={copied} closed={close} />
      )}
    </>
  )
}

/** 角色只保存默认引擎；没有默认值时在开始对话时选择。 */
const RoleRuntime = ({ role, state }: Pick<Context, 'role' | 'state'>) => {
  const { t } = useI18n()
  const model = role.modelProfileSnapshot?.name || role.model || t('CLI 默认模型')
  const skills = roleCardSkills(state, role)
  const missing = skills.filter((skill) => !skill.available)
  return (
    <div className="role-card-runtime">
      <span>{role.cli ? `${cliNames[role.cli]} · ${model}` : t('对话时选择 CLI')}</span>
      <small>
        {t(role.permission === 'read-only' ? '只读分析' : '可修改文件和运行命令')}
        {role.group && ` · ${t('分组')} ${role.group}`}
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
