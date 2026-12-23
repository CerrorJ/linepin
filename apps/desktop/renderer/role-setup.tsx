import { activeRoles } from './active-roles'
import { useState } from 'react'
import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { RoleForm } from './role-form'
import { RoleCard } from './role-card'
import { EmptyState } from './empty-state'
import { Icon } from './icon'
import { PageHeading } from './page-heading'
import { readSelectedRole, rememberSelectedRole } from './role-draft'
import { useCreatedRoleFocus } from './use-created-role-focus'
import { newRoleDraftTarget, readRoleDraftEntries, type RoleDraftEntry } from './role-draft-entries'
import { RoleDraftPicker } from './role-draft-picker'
import { restoreRoleCatalogFocus } from './role-catalog-focus'
import './role-cards.css'

export const roleCatalogDescription =
  '角色说明谁来做：职责、技能和权限。用哪个 CLI 和模型，在开始对话时选。'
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
  // 内置角色只是“直接用某个 CLI”，已由输入框的 CLI 选择代替，不在这里配置。
  const roles = activeRoles(state).filter((item) => !item.builtin)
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
    <PageHeading title="角色" description={roleCatalogDescription}>
      <div className="role-catalog-actions">
        <RoleDraftPicker entries={drafts} busy={busy} select={select} />
        <button className="primary role-create-action" onClick={create} disabled={busy}>
          <Icon name="plus" />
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
  return (
    <>
      <div className="role-card-grid">
        {roles.map((item) => (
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
        <EmptyState
          icon="user"
          title="还没有角色"
          description="不建角色也能直接用 CLI 对话。需要固定职责、技能或权限时再创建。"
        />
      )}
    </>
  )
}
