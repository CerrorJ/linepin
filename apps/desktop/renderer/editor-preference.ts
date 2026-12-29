import { editorSchema, type EditorId } from '../../../packages/system-bridge/editor-contract'

const key = 'weftpilot.editor'

/** 未选择或存储不可用时由宿主使用找到的第一个编辑器。 */
export const readEditor = (): EditorId | undefined => {
  try {
    return editorSchema.safeParse(localStorage.getItem(key)).data
  } catch {
    return undefined
  }
}

export const saveEditor = (editor: EditorId | undefined): void => {
  try {
    if (editor) localStorage.setItem(key, editor)
    else localStorage.removeItem(key)
  } catch {
    /* 只影响下次默认值，不影响本次打开。 */
  }
}
