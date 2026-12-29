import {
  closeSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

/** 文件不存在时返回 undefined；链接、超大文件和损坏内容一律报错，由调用方决定如何提示。 */
export const readSmallJson = (path: string): unknown => {
  try {
    const file = lstatSync(path)
    if (!file.isFile() || file.isSymbolicLink() || file.size > 4096) throw new Error('invalid')
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined
    throw error
  }
}

/** 同目录写好并落盘后再替换；失败不碰上一份有效内容，只清理本次创建的临时文件。 */
export const replaceJson = (path: string, value: unknown): void => {
  const temporary = `${path}.${randomUUID()}.tmp`
  let created = false
  try {
    mkdirSync(dirname(path), { recursive: true })
    const descriptor = openSync(temporary, 'wx', 0o600)
    created = true
    try {
      writeFileSync(descriptor, JSON.stringify(value), 'utf8')
      fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
    renameSync(temporary, path)
  } finally {
    if (created) removeTemporary(temporary)
  }
}

const removeTemporary = (path: string): void => {
  try {
    rmSync(path, { force: true })
  } catch {
    /* 残留的临时文件不影响使用，不能掩盖写入结果。 */
  }
}
