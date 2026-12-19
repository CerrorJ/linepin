import { autoTrialEnabled } from './role-auto-trial'
import { activeRoles } from './active-roles'
import { useState } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { RoleForm } from './role-form'
import { RoleCard } from './role-card'
import { BuiltinRoleCard } from './builtin-role-card'
import { PageHeading } from './page-heading'
import { readSelectedRole, rememberSelectedRole } from './role-draft'
import { useCreatedRoleFocus } from './use-created-role-focus'
import { newRoleDraftTarget, readRoleDraftEntries, type RoleDraftEntry } from './role-draft-entries'
import { RoleDraftPicker } from './role-draft-picker'
import { restoreRoleCatalogFocus } from './role-catalog-focus'
import './role-cards.css'

export const roleCatalogDescription = '从职责、能力到权限，让每位成员都具备明确的工作边界。'
interface Context {
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  visitSkills: (id?: string) => void
  initialRoleId?: string
  resume: boolean
  resumed: () => void
}

export const RoleSetup = ({
  state,
  actions,
  visitSkills,
  resume,
  resumed,
  initialRoleId,
}: Context) => {
  const { t } = useI18n()
  const [selected, setSelected] = useState(() => initialRoleId ?? readSelectedRole())
  const [opening, setOpening] = useState(false)
  const roles = activeRoles(state)
  const copied = useCreatedRoleFocus(roles)
  const role = roles.find((item) => item.id === selected)
  const edit = (id: string) => {
    setSelected(id)
    rememberSelectedRole(id)
    setOpening(true)
  }
  return (
    <>
      <RoleCatalogHeading
        busy={actions.busy}
        create={() => edit(newRoleDraftTarget())}
        drafts={readRoleDraftEntries(roles)}
        select={edit}
      />
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      <section className="role-catalog" aria-label={t('角色列表')}>
        <RoleForm
          key={selected}
          role={role}
          newDraftId={selected.startsWith('new.') ? selected : 'new'}
          models={state.models}
          actions={actions}
          visitSkills={visitSkills}
          resume={opening || resume}
          resumed={() => {
            setOpening(false)
            resumed()
            restoreRoleCatalogFocus()
          }}
          hideTrigger
        />
        <RoleCardList roles={roles} state={state} actions={actions} edit={edit} copied={copied} />
      </section>
    </>
  )
}

const RoleCatalogHeading = ({
  busy,
  create,
  drafts,
  select,
}: {
  busy: boolean
  create: () => void
  drafts: RoleDraftEntry[]
  select: (target: string) => void
}) => {
  const { t } = useI18n()
  return (
    <PageHeading title="执行者" description={roleCatalogDescription}>
      <div className="role-catalog-actions">
        <RoleDraftPicker entries={drafts} busy={busy} select={select} />
        <button className="primary role-create-action" onClick={create} disabled={busy}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          {t('创建角色')}
        </button>
      </div>
    </PageHeading>
  )
}

const RoleCardList = ({
  roles,
  state,
  actions,
  edit,
  copied,
}: {
  roles: WorkspaceSnapshot['roles']
  state: WorkspaceSnapshot
  actions: WorkspaceActions
  edit: (id: string) => void
  copied: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <>
      <div className="role-card-grid">
        {roles
          .filter((item) => item.builtin)
          .map((item) => (
            <BuiltinRoleCard key={item.id} role={item} actions={actions} copied={copied} />
          ))}
        {roles
          .filter((item) => !item.builtin)
          .map((item) => (
            <RoleCard
              key={item.id}
              role={item}
              state={state}
              actions={actions}
              edit={() => edit(item.id)}
              copied={copied}
            />
          ))}
      </div>
      {!roles.length && (
        <div className="empty-state">
          <h2>{t('还没有角色')}</h2>
          <p>{t('先创建清晰的职责与权限，再通过真实试运行启用。')}</p>
        </div>
      )}
      <TrialPolicy />
    </>
  )
}

const TrialPolicy = () => {
  const { t } = useI18n()
  return (
    <p className="role-catalog-note">
      {t(
        autoTrialEnabled()
          ? '保存自定义角色后会调用模型试运行，通过后自动启用。'
          : '自动试运行已关闭。保存自定义角色后，请手动试运行并启用。',
      )}
    </p>
  )
}
