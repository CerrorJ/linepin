interface FieldState {
  type: string
  validity: Pick<ValidityState, 'valueMissing' | 'patternMismatch'>
  patternHint?: string | undefined
}

/** 只给出中文原文，由调用处翻译；格式要求因字段而异，用 data-pattern-hint 说明。 */
export const validationMessage = ({ type, validity, patternHint }: FieldState): string => {
  if (validity.patternMismatch) return patternHint ?? '请检查此字段的格式'
  if (!validity.valueMissing) return '请检查此字段'
  if (type === 'checkbox') return '请先勾选此项'
  return type.startsWith('select') ? '请选择一项' : '请填写此字段'
}
