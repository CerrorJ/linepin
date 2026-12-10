import { execFile } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { basename, relative } from 'node:path'
import { promisify } from 'node:util'

const execute = promisify(execFile)
const branchName = (name: string | null) => (name && name.length <= 200 ? name : '')

/** 只读系统选择器给出的目录和固定 Git 引用；创建时仍由内核验证仓库及基线。 */
export const inspectSelectedGitFolder = async (selectedPath: string) => {
  const directory = readRealPath(selectedPath)
  const git = async (...args: string[]) => {
    const { stdout } = await execute('git', ['--no-optional-locks', '-C', directory, ...args], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 3000,
      maxBuffer: 64 * 1024,
    })
    return stdout.trim()
  }
  const root = await git('rev-parse', '--show-toplevel').catch((error: NodeJS.ErrnoException) => {
    throw new Error(error.code === 'ENOENT' ? 'GIT_UNAVAILABLE' : 'GIT_ROOT_REQUIRED')
  })
  if (relative(directory, readRealPath(root))) throw new Error('GIT_ROOT_REQUIRED')
  const [currentBranch, upstream] = await Promise.all([
    git('symbolic-ref', '--quiet', '--short', 'HEAD').catch((error: { code?: unknown }) => {
      if (error.code !== 1) throw new Error('GIT_INSPECTION_FAILED')
      return null
    }),
    git('symbolic-ref', '--quiet', 'refs/remotes/origin/HEAD').catch(() => null),
  ])
  const defaultBranch = await detectedDefault(git, upstream, currentBranch)
  return { directory, name: basename(directory), currentBranch, defaultBranch }
}

const readRealPath = (path: string) => {
  try {
    return realpathSync.native(path)
  } catch {
    throw new Error('GIT_ROOT_REQUIRED')
  }
}

const detectedDefault = async (
  git: (...args: string[]) => Promise<string>,
  upstream: string | null,
  currentBranch: string | null,
) => {
  const prefix = 'refs/remotes/origin/'
  if (!upstream?.startsWith(prefix)) return branchName(currentBranch)
  const local = upstream.slice(prefix.length)
  const localExists = await git('show-ref', '--verify', '--quiet', `refs/heads/${local}`).then(
    () => true,
    () => false,
  )
  const candidate = localExists ? local : `origin/${local}`
  const hasCommit = await git(
    'rev-parse',
    '--verify',
    '--end-of-options',
    `${candidate}^{commit}`,
  ).then(
    () => true,
    () => false,
  )
  if (hasCommit && branchName(candidate)) return candidate
  return branchName(currentBranch)
}

export const assertSelectionCurrent = (directory: string) => {
  try {
    if (!relative(directory, realpathSync.native(directory))) return
  } catch {
    // 目录已经移动、删除或不可读取，需要重新选择。
  }
  throw new Error('PROJECT_SELECTION_STALE')
}
