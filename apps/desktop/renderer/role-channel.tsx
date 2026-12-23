import { useState } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { RoleDraft } from './role-draft'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
import { RoleFeishuPairing } from './role-feishu-pairing'

interface Context {
  draft: RoleDraft
  role: RoleVersion | undefined
}

export const RoleChannel = ({ draft, role }: Context) => {
  const { t } = useI18n()
  const [mode, setMode] = useState(draft.feishuMode)
  const [manual, setManual] = useState(() => draft.feishuManual ?? hasManualDraft(draft, role))
  const associated = mode !== 'none'
  const formMode = associated && !manual && mode !== 'inherit' ? 'paired' : mode
  return (
    <div>
      <input name="feishuMode" type="hidden" value={formMode} />
      <RoleChannelChoice associated={associated} select={setMode} />
      {associated && (
        <>
          {role?.feishuBinding && <p className="field-note">{t('此角色已有飞书关联。')}</p>}
          {mode === 'inherit' && <p className="field-note">{t('保留旧工作空间渠道')}</p>}
          {!manual && <RoleFeishuPairing role={role} />}
          <label className="check-label">
            <input
              type="checkbox"
              name="roleFeishuManual"
              checked={manual}
              onChange={(event) => {
                setManual(event.target.checked)
                if (event.target.checked) setMode('existing')
              }}
            />
            {t('手动连接（高级）')}
          </label>
          <fieldset disabled={!manual} hidden={!manual}>
            <RoleChannelIdentity draft={draft} role={role} />
            <label className="check-label">
              <input type="checkbox" name="feishuEnabled" defaultChecked={draft.feishuEnabled} />
              {t('允许此角色绑定连接飞书')}
            </label>
          </fieldset>
        </>
      )}
    </div>
  )
}

const hasManualDraft = (draft: RoleDraft, role: RoleVersion | undefined) =>
  ['existing', 'new'].includes(draft.feishuMode) &&
  !!draft.feishuAppId &&
  draft.feishuAppId !== role?.feishuBinding?.appId

const RoleChannelChoice = ({
  associated,
  select,
}: {
  associated: boolean
  select: (mode: 'none' | 'existing') => void
}) => {
  const { t } = useI18n()
  return (
    <fieldset className="role-channel-selection">
      <legend>{t('飞书连接')}</legend>
      <label>
        <input
          type="radio"
          name="roleFeishuChoice"
          checked={!associated}
          onChange={() => select('none')}
        />
        {t('不关联飞书')}
      </label>
      <label>
        <input
          type="radio"
          name="roleFeishuChoice"
          checked={associated}
          onChange={() => select('existing')}
        />
        {t('关联飞书')}
      </label>
    </fieldset>
  )
}

const RoleChannelIdentity = ({ draft, role }: Context) => {
  const { t } = useI18n()
  const [appId, setAppId] = useState(draft.feishuAppId)
  return (
    <>
      <label>
        App ID
        <input
          name="feishuAppId"
          value={appId}
          onChange={(event) => setAppId(event.target.value)}
          required
          maxLength={200}
          pattern="cli_[0-9a-fA-F]{16}"
          data-pattern-hint="请填写 cli_ 开头加 16 位字符的 App ID"
          autoComplete="off"
        />
      </label>
      <div className="form-pair">
        <TextField
          label={t('租户 Tenant Key')}
          name="feishuTenantKey"
          value={draft.feishuTenantKey}
        />
        <TextField
          label={t('所有者 Open ID')}
          name="feishuOwnerOpenId"
          value={draft.feishuOwnerOpenId}
        />
      </div>
      <TextField label={t('通知会话 Chat ID')} name="feishuChatId" value={draft.feishuChatId} />
      <RoleChannelSecret required={!role?.feishuBinding || appId !== role.feishuBinding.appId} />
    </>
  )
}

const RoleChannelSecret = ({ required }: { required: boolean }) => {
  const { t } = useI18n()
  return (
    <>
      <label>
        App Secret
        <input
          name="roleFeishuSecret"
          type="password"
          autoComplete="new-password"
          maxLength={16384}
          required={required}
        />
      </label>
      <p className="field-note">
        {t('留空沿用本应用密钥；更换 App ID 时必须填写新密钥。保存不会自动连接。')}
      </p>
    </>
  )
}
