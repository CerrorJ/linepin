import { useEffect, useState } from 'react'
import type { ModelProfile } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { CliModelCatalog } from './cli-model-catalog'
import { TextField } from './form-fields'
import { useCliCheck } from './use-cli-check'
import { EffortOptions } from './effort-options'
import { supportedEfforts } from './model-efforts'

export const ModelProviderFields = ({ profile }: { profile: ModelProfile | undefined }) => {
  const { t } = useI18n()
  const [cli, setCli] = useState<ModelProfile['cli']>(profile?.cli ?? 'codex')
  const [custom, setCustom] = useState(usesCustomProvider(profile))
  const { model, reasoningEffort: effort } = savedModel(profile, cli, custom)
  return (
    <>
      <EnginePicker cli={cli} setCli={setCli} setCustom={setCustom} />
      <label>
        {t('认证方式')}
        <select
          name="provider"
          value={custom ? 'custom' : 'cli-managed'}
          onChange={(event) => setCustom(event.target.value === 'custom')}
        >
          <option value="cli-managed">{t('使用 CLI 账户')}</option>
          {cli !== 'agy' && <option value="custom">{t('自定义接口与密钥')}</option>}
        </select>
      </label>
      {custom ? (
        <>
          <CustomProviderFields profile={profile} />
          <TextField
            key={cli}
            label={t('模型标识（可选）')}
            name="model"
            value={model}
            optional
            placeholder={t('留空使用 CLI 默认模型')}
          />
          <ProfileEffort key={`${cli}:effort`} saved={effort} efforts={supportedEfforts([])} />
        </>
      ) : (
        <AccountModelCatalog key={cli} cli={cli} model={model} effort={effort} />
      )}
    </>
  )
}

const usesCustomProvider = (profile: ModelProfile | undefined) =>
  !!profile && profile.provider !== 'cli-managed'

/** 换了 CLI 或认证方式后，原来的模型和强度不再适用。 */
const savedModel = (
  profile: ModelProfile | undefined,
  cli: ModelProfile['cli'],
  custom: boolean,
): Pick<ModelProfile, 'model' | 'reasoningEffort'> =>
  profile?.cli === cli && custom === usesCustomProvider(profile)
    ? profile
    : { model: '', reasoningEffort: '' }

const AccountModelCatalog = ({
  cli,
  model,
  effort,
}: {
  cli: ModelProfile['cli']
  model: string
  effort: string
}) => {
  const checks = useCliCheck(cli)
  const [selected, select] = useState(model)
  const { check } = checks
  useEffect(() => {
    if (cli !== 'agy') void check('models')
  }, [check, cli])
  const efforts = supportedEfforts(checks.results.models?.models ?? [], {
    custom: false,
    model: selected,
  })
  return (
    <>
      <CliModelCatalog model={model} disabled={false} checks={checks} changed={select} />
      <ProfileEffort saved={effort} efforts={efforts} />
    </>
  )
}

const ProfileEffort = ({ saved, efforts }: { saved: string; efforts: string[] }) => {
  const { t } = useI18n()
  const [effort, setEffort] = useState(saved)
  return (
    <label>
      {t('推理强度')}
      <select name="effort" value={effort} onChange={(event) => setEffort(event.target.value)}>
        <EffortOptions efforts={efforts} selected={effort} emptyLabel="CLI 默认" />
      </select>
    </label>
  )
}

const CustomProviderFields = ({ profile }: { profile: ModelProfile | undefined }) => {
  const { t } = useI18n()
  return (
    <>
      <label>
        {t('接口地址')}
        <input
          name="baseUrl"
          required
          maxLength={2048}
          defaultValue={profile?.baseUrl ?? ''}
          placeholder="https://api.example.com/v1"
        />
      </label>
      <label>
        {t('API 密钥')}
        <input
          name="secret"
          type="password"
          autoComplete="new-password"
          maxLength={16384}
          placeholder={profile?.credentialRef ? t('留空保留该接口的已有密钥') : ''}
          required={!profile?.credentialRef}
        />
      </label>
      <p className="field-note">{t('修改接口地址需重新填写密钥；旧版本继续使用原密钥。')}</p>
    </>
  )
}

const EnginePicker = ({
  cli,
  setCli,
  setCustom,
}: {
  cli: ModelProfile['cli']
  setCli: (cli: ModelProfile['cli']) => void
  setCustom: (custom: boolean) => void
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('兼容 CLI')}
      <select
        name="cli"
        value={cli}
        onChange={(event) => {
          const value = event.target.value as ModelProfile['cli']
          setCli(value)
          if (value === 'agy') setCustom(false)
        }}
      >
        <option value="codex">Codex</option>
        <option value="agy">Antigravity</option>
        <option value="claude">Claude Code</option>
      </select>
    </label>
  )
}
