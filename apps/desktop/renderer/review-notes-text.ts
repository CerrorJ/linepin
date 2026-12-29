export interface ReviewNote {
  id: string
  path: string
  /** 差异中的行序号，用来把意见放回原来的位置。 */
  row: number
  line: number | undefined
  removed: boolean
  code: string
  text: string
}

/** 引用原代码行：执行者继续修改后行号会变，内容仍能对上。 */
export const reviewReason = (text: string, notes: ReviewNote[]): string => {
  const comments = notes.map((note) => {
    const position = note.removed ? `原第 ${note.line} 行（已删除）` : `第 ${note.line} 行`
    const code = note.code.trim().slice(0, 200)
    const quote = code ? `\n  > ${code}` : ''
    return `- ${note.path}${note.line === undefined ? '' : ` ${position}`}${quote}\n  ${note.text.replace(/\n/g, '\n  ')}`
  })
  return [text.trim(), comments.length ? `针对改动的意见：\n${comments.join('\n')}` : '']
    .filter(Boolean)
    .join('\n\n')
}
