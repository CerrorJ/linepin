/** 统一 diff 中的单个文件；只用于展示，不参与任何业务判断。 */
export interface DiffFile {
  path: string
  added: number
  removed: number
  binary: boolean
  lines: string[]
}

const header = /^diff --git (?:a\/.+?|"a\/.+?") (?:b\/(.+)|"b\/(.+)")$/

// Git 在默认 quotePath 下会将非 ASCII 路径写成八进制 UTF-8 字节。
const decodeGitName = (raw: string) =>
  raw.replace(/\\\\|\\"|(?:\\[0-7]{3})+/g, (token) => {
    if (token.length === 2) return token.slice(1)
    const bytes = token
      .slice(1)
      .split('\\')
      .map((part) => parseInt(part, 8))
    return new TextDecoder().decode(new Uint8Array(bytes))
  })

/** 解析 git 统一 diff。无法识别的前导内容归入首个文件之前并忽略，保证异常输入不抛错。 */
export const parseUnifiedDiff = (diff: string): DiffFile[] => {
  const files: DiffFile[] = []
  let current: DiffFile | undefined
  for (const line of diff.split(/\r?\n/)) {
    const match = header.exec(line)
    if (match) {
      current = {
        path: match[1] ?? decodeGitName(match[2] ?? ''),
        added: 0,
        removed: 0,
        binary: false,
        lines: [],
      }
      files.push(current)
      continue
    }
    if (!current) continue
    current.lines.push(line)
    countLine(current, line)
  }
  return files
}

const countLine = (file: DiffFile, line: string) => {
  if (line === 'GIT binary patch' || line.startsWith('Binary files ')) file.binary = true
  else if (line.startsWith('+++') || line.startsWith('---')) return
  else if (line.startsWith('+')) file.added++
  else if (line.startsWith('-')) file.removed++
}

/** 只显示 hunk 及其内容，去掉 index/mode 等元数据行。 */
export const visibleDiffLines = (file: DiffFile): string[] => {
  const start = file.lines.findIndex((line) => line.startsWith('@@'))
  return start < 0 ? [] : file.lines.slice(start)
}
