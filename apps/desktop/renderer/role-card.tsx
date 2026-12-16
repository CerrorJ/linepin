import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { RoleManagement } from './role-management'
import { RoleCopy } from './role-copy'
import { RoleArchive, RoleChannelToggle } from './role-card-extras'
import { roleCardStatus, roleCardSkills, roleHasActiveTrial } from './role-card-view'

interface Context {
  role: RoleVersion
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  edit: () => void
  copied: (id: string) => void
}

export const RoleCard = ({ role, state, actions, edit, copied }: Context) => {
  const { t } = useI18n()
  const profile = role.modelProfileSnapshot
  const modelLabel = profile
    ? `${profile.name} · v${profile.version}`
    : role.model || t('CLI 默认模型')
  return (
    <article
      className="role-card"
      data-role-id={role.id}
      data-role-version={role.version}
      aria-label={role.name}
    >
      <button
        className="role-card-main"
        onClick={edit}
        aria-label={`${t('编辑角色配置')} · ${role.name}`}
      >
        <span className="role-card-top">
          <span className="role-avatar" aria-hidden="true">
            {Array.from(role.name)[0]}
          </span>
          <span className="role-card-identity">
            <strong>{role.name}</strong>
          </span>
          <EditMark />
        </span>
        <span className="role-card-description">{role.responsibility}</span>
        <span className="role-card-runtime">
          <span>{role.cli}</span>
          <span>{modelLabel}</span>
        </span>
        <RoleSkillTags state={state} role={role} />
      </button>
      <RoleCardLifecycle role={role} state={state} actions={actions} copied={copied} />
    </article>
  )
}

const RoleCardLifecycle = ({ role, state, actions, copied }: Omit<Context, 'edit'>) => {
  const { t } = useI18n()
  return (
    <>
      <div className="role-card-footer">
        <span className="badge">{t(roleCardStatus(state, role))}</span>
        <span>{t(role.permission === 'read-only' ? '只读分析' : '允许修改项目文件')}</span>
      </div>
      {roleHasActiveTrial(state, role.id) && (
        <p className="role-card-note">{t('有尚未结束的试运行，请在运行设置中核对。')}</p>
      )}
      <div className="role-card-channel">
        <RoleChannelToggle role={role} state={state} />
      </div>
      <div className="role-card-actions">
        <RoleManagement role={role} state={state} actions={actions} />
        <RoleCopy role={role} actions={actions} copied={copied} />
        {!role.builtin && <RoleArchive role={role} state={state} actions={actions} />}
      </div>
    </>
  )
}

const RoleSkillTags = ({ state, role }: Pick<Context, 'state' | 'role'>) => {
  const { t } = useI18n()
  const skills = roleCardSkills(state, role)
  return (
    <span className="role-card-skills">
      {skills.length ? (
        skills.map((skill) => (
          <span
            key={skill.id}
            className={skill.available ? 'role-skill-tag' : 'role-skill-tag unavailable'}
          >
            {skill.name}
            {!skill.available && ` · ${t('不可用')}`}
          </span>
        ))
      ) : (
        <span className="role-skill-tag">{t('尚未绑定技能')}</span>
      )}
    </span>
  )
}

const EditMark = () => (
  <svg
    className="role-card-edit-mark"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    <path d="m14 5 5 5M4 20l4-1 12-12-4-4L4 15v5Z" />
  </svg>
)
