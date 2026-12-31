import { useState } from 'react'
import type { ModelProfile, RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { RoleDraft } from './role-draft'
import { useI18n } from './preferences'
import type { ExecutorCli } from './default-executors'
import { CliModelCatalog } from './cli-model-catalog'
import { latestVersions } from './object-versions'
import { useCliCheck } from './use-cli-check'
import { RoleEnvironment } from './role-environment'

interface RuntimeProps {
  role: RoleVersion | undefined
  models: ModelProfile[]
  draft: RoleDraft
}

/** 角色与 CLI 分离：这里只设默认值，每次对话都可以改选。 */
export const RoleRuntime = (props: RuntimeProps) => {
  const { t } = useI18n()
  const [cli, setCli] = useState(props.draft.cli)
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false)
  return (
    <>
      <label>
        {t('默认 CLI')}
        <select
          name="cli"
          value={cli}
          onChange={(event) => setCli(event.target.value as RoleDraft['cli'])}
        >
          <option value="">{t('不预设，开始对话时选择')}</option>
          <option value="codex">Codex</option>
          <option value="agy">Antigravity</option>
          <option value="claude">Claude Code</option>
        </select>
      </label>
      {cli === 'agy' && (
        <p className="field-note">{t('Antigravity 仅支持可写角色，登录状态未验证。')}</p>
      )}
      {cli && (
        <RoleModelFields
          key={cli}
          {...props}
          cli={cli}
          diagnosticsOpen={diagnosticsOpen}
          setDiagnosticsOpen={setDiagnosticsOpen}
        />
      )}
    </>
  )
}

const RoleModelFields = ({
  role,
  models,
  draft,
  cli,
  diagnosticsOpen,
  setDiagnosticsOpen,
}: RuntimeProps & {
  cli: ExecutorCli
  diagnosticsOpen: boolean
  setDiagnosticsOpen: (open: boolean) => void
}) => {
  const { t } = useI18n()
  const checks = useCliCheck(cli)
  const [profile, setProfile] = useState(draft.cli === cli ? draft.profile : '')
  const options = roleModelOptions(role, models, profile).filter((item) => item.cli === cli)
  return (
    <>
      <CliModelCatalog
        model={draft.cli === cli ? draft.model : ''}
        disabled={!!profile}
        checks={checks}
      />
      {options.length || profile ? (
        <details className="role-optional" open={!!profile}>
          <summary>{t('使用保存的模型配置')}</summary>
          <RoleModelSelector profile={profile} select={setProfile} options={options} />
        </details>
      ) : (
        <input type="hidden" name="profile" value="" />
      )}
      {role?.modelProfileSnapshot && (
        <p className="field-note">
          {t('当前固定模型版本：')}
          {role.modelProfileSnapshot.name} · v{role.modelProfileSnapshot.version}
        </p>
      )}
      <CliDiagnostics
        cli={cli}
        checks={checks}
        open={diagnosticsOpen}
        setOpen={setDiagnosticsOpen}
      />
    </>
  )
}

const CliDiagnostics = ({
  cli,
  checks,
  open,
  setOpen,
}: {
  cli: ExecutorCli
  checks: ReturnType<typeof useCliCheck>
  open: boolean
  setOpen: (open: boolean) => void
}) => {
  const { t } = useI18n()
  return (
    <details className="role-optional" open={open}>
      <summary
        onClick={(event) => {
          // toggle事件异步派发；紧接着切换CLI会重挂载本组件，等它回写会丢失展开状态。
          event.preventDefault()
          setOpen(!open)
        }}
      >
        {t('CLI 诊断')}
      </summary>
      <RoleEnvironment cli={cli} checks={checks} />
    </details>
  )
}

const RoleModelSelector = ({
  profile,
  select,
  options,
}: {
  profile: string
  select: (value: string) => void
  options: ModelProfile[]
}) => {
  const { t } = useI18n()
  const missing = profile && !options.some((item) => `${item.id}@${item.version}` === profile)
  return (
    <label>
      {t('模型配置')}
      <select name="profile" value={profile} onChange={(event) => select(event.target.value)}>
        <option value="">{t('由 CLI 决定')}</option>
        {missing && <option value={profile}>{t('固定模型版本不可用，请重新选择')}</option>}
        {options.map((item) => (
          <option key={`${item.id}@${item.version}`} value={`${item.id}@${item.version}`}>
            {item.name} · v{item.version}
          </option>
        ))}
      </select>
    </label>
  )
}

/** 基线与草稿的确切引用都保留；模型新增版本不能让正在编辑的选择回退到CLI账户。 */
const roleModelOptions = (
  role: RoleVersion | undefined,
  models: ModelProfile[],
  profile: string,
): ModelProfile[] => {
  const pinned = role?.modelProfileSnapshot
  const selected = models.find((item) => `${item.id}@${item.version}` === profile)
  const candidates = [
    ...latestVersions(models),
    ...(pinned ? [pinned] : []),
    ...(selected ? [selected] : []),
  ]
  return [...new Map(candidates.map((item) => [`${item.id}@${item.version}`, item])).values()]
}
