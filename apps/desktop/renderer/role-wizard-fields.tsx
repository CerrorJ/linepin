import type { ModelProfile } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { RoleSavedSummary } from './role-saved-summary'
import type { RoleWizard } from './use-role-wizard'
import { RoleBasics, RolePermission } from './role-configuration-fields'
import { RoleRuntime } from './role-runtime'
import { RoleSkills } from './role-skills'
import { useI18n } from './preferences'
import { RoleChannel } from './role-channel'

export const roleSteps = ['角色信息', '执行方式'] as const

export const RoleWizardFields = ({
  wizard,
  models,
  actions,
  visitSkills,
}: {
  wizard: RoleWizard
  models: ModelProfile[]
  actions: WorkspaceActions
  visitSkills: () => void
}) => {
  const { t } = useI18n()
  const step = wizard.saved ? 2 : wizard.step
  const sections = [
    <RoleBasics draft={wizard.initial} />,
    <>
      <RoleRuntime role={wizard.base} models={models} draft={wizard.initial} />
      <RolePermission draft={wizard.initial} />
      <details className="role-optional" data-role-options="skills">
        <summary>Skills</summary>
        <RoleSkills skills={actions.state?.skills ?? []} selected={wizard.initial.skills} />
        <button type="button" onClick={visitSkills}>
          {t('去技能市场')}
        </button>
      </details>
      <details className="role-optional" data-role-options="feishu">
        <summary>{t('飞书连接')}</summary>
        <RoleChannel draft={wizard.initial} role={wizard.base} />
      </details>
    </>,
    wizard.saved ? <RoleSavedSummary role={wizard.savedRole} state={actions.state} /> : null,
  ]
  return sections.map((content, index) => (
    <section key={index} data-role-step={index} hidden={step !== index}>
      <h3 tabIndex={-1}>{t(roleSteps[index] ?? '角色已保存，可以使用')}</h3>
      {content}
    </section>
  ))
}
