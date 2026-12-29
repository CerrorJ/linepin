import { existsSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { EditorId } from '../../../packages/system-bridge/editor-contract'

/** 解析符号链接后再判断归属：执行者可能在目录里建立指向外部的链接。 */
export const containedFile = (root: string, path: string): string | undefined => {
  const target = join(root, path)
  if (isAbsolute(path) || !existsSync(target)) return undefined
  const base = realpathSync(root)
  const file = realpathSync(target)
  const inside = relative(base, file)
  if (!inside || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside))
    return undefined
  return statSync(file).isFile() ? file : undefined
}

export const editorLink = (editor: EditorId, file: string, line = 1): string =>
  `${editor}://file${pathToFileURL(file).pathname}:${line}`
