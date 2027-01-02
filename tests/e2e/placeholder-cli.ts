import { mkdir, writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'

/**
 * 内核只确认 CLI 文件存在，才允许直接使用该 CLI 开始对话。占位文件排在 PATH 最前，
 * 使结果不取决于本机装了什么；它不能执行，也就不会误调用真实 CLI。
 */
export const placeholderCli = async (directory: string): Promise<NodeJS.ProcessEnv> => {
  const tools = join(directory, 'placeholder-cli')
  await mkdir(tools, { recursive: true })
  for (const cli of ['codex', 'claude', 'agy']) {
    if (process.platform === 'win32') await writeFile(join(tools, `${cli}.exe`), '')
    else await writeFile(join(tools, cli), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  }
  const path = [tools, process.env.PATH ?? ''].join(delimiter)
  return { PATH: path, Path: path }
}
