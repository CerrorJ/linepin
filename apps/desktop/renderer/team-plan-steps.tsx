import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { useI18n } from './preferences'
import { TextField } from './form-fields'
interface Context {
  seed: string
  initial: string[]
  steps: string[]
  roles: RoleVersion[]
  remove: (key: string) => void
}
export const TeamPlanSteps = ({ steps, roles, remove, seed, initial }: Context) => (
  <>
    {steps.map((step, index) => (
      <StepEditor
        key={step}
        step={step}
        seed={seed}
        initial={initial}
        index={index}
        steps={steps}
        roles={roles}
        remove={remove}
      />
    ))}
  </>
)
const StepEditor = ({
  step,
  seed,
  initial,
  index,
  steps,
  roles,
  remove,
}: Context & { step: string; index: number }) => {
  const { t } = useI18n()
  const position = initial.indexOf(step)
  const preset = seed && position >= 0
  const role = roles[(position < 0 ? index : position) % roles.length]
  const work = position === 0 ? t('按职责完成任务') : t('复核上游交付并按职责完善')
  const label = preset ? role?.name + ' · ' + work : ''
  return (
    <fieldset className="plan-step">
      <legend>
        {t('子任务')} {index + 1}
      </legend>
      <TextField label={t('子任务名称')} value={label.slice(0, 200)} name={`title:${step}`} />
      <StepRole step={step} roles={roles} role={role} />
      <TextField
        label={t('子任务目标')}
        value={preset ? seed : ''}
        name={`goal:${step}`}
        multiline
      />
      <TextField
        label={t('子任务验收条件')}
        value={preset ? seed : ''}
        name={`criteria:${step}`}
        multiline
      />
      <Dependencies
        step={step}
        steps={steps}
        previous={preset ? initial[position - 1] : undefined}
      />
      <button type="button" disabled={steps.length === 1} onClick={() => remove(step)}>
        {t('移除此子任务')}
      </button>
    </fieldset>
  )
}

const Dependencies = ({
  step,
  steps,
  previous,
}: {
  step: string
  steps: string[]
  previous: string | undefined
}) => {
  const { t } = useI18n()
  return (
    <fieldset>
      <legend>{t('依赖的子任务')}</legend>
      {steps
        .filter((other) => other !== step)
        .map((other) => (
          <label className="check-label" key={other}>
            <input
              type="checkbox"
              name={`dependencies:${step}`}
              value={other}
              defaultChecked={previous === other}
            />
            {t('子任务')} {steps.indexOf(other) + 1}
          </label>
        ))}
      {steps.length === 1 && <p>{t('独立执行，无上游依赖。')}</p>}
    </fieldset>
  )
}

const StepRole = ({
  step,
  roles,
  role,
}: {
  step: string
  roles: RoleVersion[]
  role: RoleVersion | undefined
}) => {
  const { t } = useI18n()
  return (
    <label>
      {t('执行角色')}
      <select name={`role:${step}`} defaultValue={role?.id} required>
        {roles.map((role) => (
          <option key={role.id} value={role.id}>
            {role.name} · {role.cli} ·{' '}
            {t(role.permission === 'workspace-write' ? '可写入' : '只读分析')}
          </option>
        ))}
      </select>
    </label>
  )
}
