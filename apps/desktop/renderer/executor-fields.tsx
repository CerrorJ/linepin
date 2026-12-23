import type { WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import { defaultModelChoice, roleDefaultModel } from './conversation-engine'
import { EngineFields } from './engine-fields'
import type { ExecutorChoice, ExecutorDraft } from './executor-choice'
import { useI18n } from './preferences'

/** 新对话的两项独立选择：左边用什么 CLI 和模型，右边由谁来做。 */
export const ExecutorFields = ({
  state,
  choice,
  change,
  disabled,
}: {
  state: Pick<WorkspaceSnapshot, 'models'>
  choice: ExecutorChoice
  change: (patch: Partial<ExecutorDraft>) => void
  disabled: boolean
}) => (
  <div className="composer-choices">
    <EngineFields
      state={state}
      cli={choice.cli}
      changeCli={(cli) => change({ cli, ...defaultModelChoice })}
      choice={choice.model}
      fallback={roleDefaultModel(choice.role, choice.cli)}
      change={change}
      disabled={disabled}
    />
    <RoleSelect
      choice={choice}
      disabled={disabled}
      // 换角色后回到该角色的默认引擎，避免把上一个角色的模型带过去。
      select={(executor) => change({ executor, cli: '', ...defaultModelChoice })}
    />
  </div>
)

const RoleSelect = ({
  choice,
  select,
  disabled,
}: {
  choice: ExecutorChoice
  select: (value: string) => void
  disabled: boolean
}) => {
  const { t } = useI18n()
  return (
    <label className="task-role-select">
      <span>{t('角色或团队')}</span>
      <select
        name="role"
        aria-label={t('角色或团队')}
        value={choice.value}
        disabled={disabled}
        onChange={(event) => select(event.target.value)}
      >
        <option value="">{t('不指定角色')}</option>
        {choice.roles.length > 0 && (
          <optgroup label={t('角色')}>
            {choice.roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </optgroup>
        )}
        {choice.teams.length > 0 && (
          <optgroup label={t('团队')}>
            {choice.teams.map((team) => (
              <option key={team.id} value={`team:${team.id}`}>
                {team.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}
