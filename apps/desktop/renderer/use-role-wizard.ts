import { useEffect, type RefObject } from 'react'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { useRoleSave } from './use-role-save'
import { useRoleFormDraft } from './use-role-form-draft'

type WizardField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

/** 只持有表单和确切版本引用；试运行与就绪状态始终读取共享内核。 */
export const useRoleWizard = (
  role: RoleVersion | undefined,
  actions: WorkspaceActions,
  newDraftId?: string,
) => {
  const { t } = useI18n()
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
    if (next > draft.step && !validStep(draft.form.current, draft.step, t)) return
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
    clearInvalid: clearFieldError,
    reload: () => {
      draft.reload(currentRole)
      edited()
    },
    save: (event: React.FormEvent<HTMLFormElement>) => {
      if (validStep(draft.form.current, 1, t)) return save(event)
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

/** 用字段级内联错误替代浏览器原生橙色气泡，并保留标签在可视区域内。 */
const validStep = (
  form: HTMLFormElement | null,
  step: number,
  t: (text: string) => string,
): boolean => {
  const fields = Array.from(
    form?.querySelectorAll<WizardField>(
      `[data-role-step="${step}"] input, [data-role-step="${step}"] select, [data-role-step="${step}"] textarea`,
    ) ?? [],
  )
  let firstInvalid: WizardField | undefined
  for (const field of fields) {
    if (field.checkValidity()) {
      clearFieldError(field)
      continue
    }
    firstInvalid ??= field
    showFieldError(field, fieldMessage(field, t))
  }
  if (!firstInvalid) return true
  const details = firstInvalid.closest('details')
  if (details) details.open = true
  const anchor = firstInvalid.closest('label') ?? firstInvalid
  anchor.scrollIntoView({ block: 'nearest' })
  firstInvalid.focus({ preventScroll: true })
  return false
}

const fieldMessage = (field: WizardField, t: (text: string) => string) => {
  if (field.validity.valueMissing) return t('请填写此字段')
  if (field.validity.patternMismatch) return t('请使用小写字母、数字与连字符')
  return field.validationMessage || t('请填写此字段')
}

const showFieldError = (field: WizardField, message: string) => {
  field.setAttribute('aria-invalid', 'true')
  const container = field.closest('.field-group') ?? field.closest('label') ?? field.parentElement
  if (!container) return
  let hint = container.querySelector<HTMLParagraphElement>(':scope > .field-validation-error')
  if (!hint) {
    hint = document.createElement('p')
    hint.className = 'field-validation-error'
    container.append(hint)
  }
  hint.textContent = message
}

const clearFieldError = (target: EventTarget | null) => {
  if (!(
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  ))
    return
  target.removeAttribute('aria-invalid')
  const container =
    target.closest('.field-group') ?? target.closest('label') ?? target.parentElement
  container?.querySelector(':scope > .field-validation-error')?.remove()
}

export type RoleWizard = ReturnType<typeof useRoleWizard>
