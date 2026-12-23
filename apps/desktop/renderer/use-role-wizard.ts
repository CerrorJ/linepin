import { useEffect, type RefObject } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { useRoleSave } from './use-role-save'
import { useRoleFormDraft } from './use-role-form-draft'

type WizardField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** 只持有表单和确切版本引用；试运行与就绪状态始终读取共享内核。 */
export const useRoleWizard = (
  role: RoleVersion | undefined,
  actions: WorkspaceActions,
  newDraftId?: string,
) => {
  const draft = useRoleFormDraft(role, actions.state?.roles ?? [], newDraftId)
  const { saved, savedRole, save, edited } = useRoleSave({
    base: draft.base,
    baseMissing: draft.baseMissing,
    draftKey: draft.key,
    revision: draft.revision,
    actions,
  })
  const id = (saved ?? draft.base ?? role)?.id
  const currentRole = findCurrentRole(actions, id)
  const persist = (next = draft.step) => {
    if (!saved) draft.persist(next)
  }
  const changeStep = (next: number) => {
    if (actions.busy) return
    if (next > draft.step && !validStep(draft.form.current, draft.step)) return
    if (saved) {
      if (!savedRole) return
      draft.adopt(savedRole)
      edited()
    } else draft.persist(next)
    draft.selectStep(next)
  }
  useRoleStepFocus(draft.form, saved ? 2 : draft.step, draft.revision)
  return {
    ...draft,
    currentRole,
    saved,
    savedRole,
    persist,
    changeStep,
    reload: () => {
      draft.reload(currentRole)
      edited()
    },
    save: (event: React.FormEvent<HTMLFormElement>) => {
      if (validStep(draft.form.current, 1)) return save(event)
    },
  }
}

const findCurrentRole = (actions: WorkspaceActions, id: string | undefined) =>
  latestVersions(actions.state?.roles ?? []).find((item) => item.id === id)

/** 窄窗及resize保持当前标记可见；切步/明确重载后焦点进入新的内容。 */
const useRoleStepFocus = (
  form: RefObject<HTMLFormElement | null>,
  step: number,
  revision: number,
) => {
  useEffect(() => {
    const reveal = () =>
      form.current
        ?.querySelector<HTMLElement>('.role-steps [aria-current]')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    reveal()
    form.current?.querySelector<HTMLElement>(`[data-role-step="${step}"] h3`)?.focus()
    window.addEventListener('resize', reveal)
    return () => window.removeEventListener('resize', reveal)
  }, [form, step, revision])
}

/** 逐个校验当前步骤；提示和聚焦由全局内联校验统一处理。 */
const validStep = (form: HTMLFormElement | null, step: number): boolean => {
  const fields = Array.from(
    form?.querySelectorAll<WizardField>(
      `[data-role-step="${step}"] input, [data-role-step="${step}"] select, [data-role-step="${step}"] textarea`,
    ) ?? [],
  )
  return fields.filter((field) => !field.checkValidity()).length === 0
}

export type RoleWizard = ReturnType<typeof useRoleWizard>
