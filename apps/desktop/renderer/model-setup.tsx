import { useState } from 'react'
import type { ModelProfile } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { cliNames } from './cli-identity'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
import { latestVersions } from './object-versions'
import { ModelProviderFields } from './model-provider-fields'
import { modelDraft } from './model-draft'
import { SubmissionError } from './submission-error'

export const ModelSetup = ({ actions }: { actions: WorkspaceActions }) => {
  const { t } = useI18n()
  const [selected, setSelected] = useState<string | null>(null)
  if (!actions.state) return <p role="status">{t('内核状态待刷新')}</p>
  const profiles = latestVersions(actions.state.models)
  const profile = profiles.find((item) => item.id === selected)
  const editing = !!profile || selected === '' || profiles.length === 0
  const select = (id: string | null) => {
    actions.clearError()
    setSelected(id)
  }
  return (
    <section className="setup-section">
      <h2>{t(editing ? (profile ? '编辑模型配置' : '新建模型配置') : '模型配置')}</h2>
      {editing ? (
        <ModelForm
          key={profile ? `${profile.id}:${profile.version}` : 'new'}
          profile={profile}
          actions={actions}
          onSaved={() => setSelected(null)}
          onCancel={profiles.length > 0 ? () => select(null) : undefined}
        />
      ) : (
        <>
          <button type="button" className="primary" onClick={() => select('')}>
            {t('新建模型配置')}
          </button>
          <ul className="object-list model-profile-list">
            {profiles.map((item) => (
              <li key={item.id} data-model-version={item.version}>
                <span>{item.name}</span>
                <small className="muted">
                  {cliNames[item.cli]} · {item.model || t('CLI 默认模型')}
                </small>
                <button
                  type="button"
                  aria-label={`${t('编辑')} ${item.name}`}
                  onClick={() => select(item.id)}
                >
                  {t('编辑')}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
const ModelForm = ({
  profile,
  actions,
  onSaved,
  onCancel,
}: {
  profile: ModelProfile | undefined
  actions: WorkspaceActions
  onSaved: () => void
  onCancel: (() => void) | undefined
}) => {
  const { t } = useI18n()
  return (
    <form onSubmit={(event) => submitModel(event, profile, actions, onSaved)}>
      <TextField label={t('配置名称')} name="name" value={profile?.name ?? ''} />
      <ModelProviderFields profile={profile} />
      <label>
        {t('推理强度')}
        <select name="effort" defaultValue={profile?.reasoningEffort ?? ''}>
          {['', 'low', 'medium', 'high', 'xhigh', 'max'].map((value) => (
            <option key={value} value={value}>
              {value || t('CLI 默认')}
            </option>
          ))}
        </select>
      </label>
      <p className="field-note">{t('模型和推理强度是否可用，以实际执行结果为准。')}</p>
      <SubmissionError message={actions.error} />
      {profile && <p className="field-note">{t('已使用此配置的角色和对话会继续使用原版本。')}</p>}
      <div className="button-row">
        <button type="submit" className="primary" disabled={actions.busy}>
          {t(profile ? '保存新版本' : '创建模型配置')}
        </button>
        {onCancel && (
          <button type="button" disabled={actions.busy} onClick={onCancel}>
            {t('取消')}
          </button>
        )}
      </div>
    </form>
  )
}
const submitModel = (
  event: React.FormEvent<HTMLFormElement>,
  profile: ModelProfile | undefined,
  actions: WorkspaceActions,
  onSaved: () => void,
) => {
  event.preventDefault()
  const element = event.currentTarget
  const form = new FormData(element)
  void actions.saveModel(modelDraft(form, profile)).then((result) => {
    if (!result) return
    const field = element.elements.namedItem('secret')
    if (field instanceof HTMLInputElement) field.value = ''
    onSaved()
  })
}
