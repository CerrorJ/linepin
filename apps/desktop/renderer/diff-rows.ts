import { visibleDiffLines, type DiffFile } from './diff-summary'

export interface DiffRow {
  kind: 'hunk' | 'added' | 'removed' | 'context' | 'note'
  text: string
  before?: number
  after?: number
}

const hunkHeader = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@ ?(.*)$/

/** 为统一 diff 的可见行补上新旧行号；行号只用于阅读，不回写任何内容。 */
export const diffRows = (file: DiffFile): DiffRow[] => {
  let before = 0
  let after = 0
  const rows: DiffRow[] = []
  const lines = visibleDiffLines(file)
  // 原文以换行结尾时会多切出一个空串；真正的空白上下文行带有前导空格，不受影响。
  if (lines.at(-1) === '') lines.pop()
  for (const line of lines) {
    const hunk = hunkHeader.exec(line)
    if (hunk) {
      before = Number(hunk[1])
      after = Number(hunk[2])
      rows.push({ kind: 'hunk', text: hunk[3] || '…' })
      continue
    }
    const row = numberedRow(line, before, after)
    if (row.before !== undefined) before++
    if (row.after !== undefined) after++
    rows.push(row)
  }
  return rows
}

const numberedRow = (line: string, before: number, after: number): DiffRow => {
  if (line.startsWith('+')) return { kind: 'added', text: line.slice(1), after }
  if (line.startsWith('-')) return { kind: 'removed', text: line.slice(1), before }
  if (line.startsWith('\\')) return { kind: 'note', text: line.slice(2) }
  return { kind: 'context', text: line.slice(1), before, after }
}

export const diffTotals = (files: DiffFile[]) => ({
  files: files.length,
  added: files.reduce((sum, file) => sum + file.added, 0),
  removed: files.reduce((sum, file) => sum + file.removed, 0),
})
