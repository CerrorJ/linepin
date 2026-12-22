import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { delimiter, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import {
  createKernel,
  type EmbeddedKernel,
  type KernelOptions,
} from '@linepin/agent-team-kernel/kernel'
import {
  workspaceSnapshotSchema,
  type BusinessCommand,
  type KernelRequest,
  type WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'

type Request = KernelRequest extends infer Item
  ? Item extends KernelRequest
    ? Omit<Item, 'protocolVersion' | 'requestId'>
    : never
  : never

const send = async (kernel: EmbeddedKernel, request: Request): Promise<unknown> => {
  const response = await kernel.dispatch({
    ...request,
    protocolVersion: 1,
    requestId: randomUUID(),
  })
  if (response.status === 'rejected') throw new Error(response.error.code)
  return response.result
}

const issue = async (kernel: EmbeddedKernel, command: BusinessCommand): Promise<string> => {
  const result = await send(kernel, {
    method: 'workspace.command',
    key: randomUUID(),
    command,
  })
  return (result as { id: string }).id
}

const until = async (
  kernel: EmbeddedKernel,
  ready: (state: WorkspaceSnapshot) => boolean,
): Promise<WorkspaceSnapshot> => {
  for (let attempt = 0; attempt < 200; attempt++) {
    const state = workspaceSnapshotSchema.parse(
      await send(kernel, { method: 'workspace.snapshot' }),
    )
    if (ready(state)) return state
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('OWNER_CONFIRMATION_FIXTURE_TIMEOUT')
}

/** 普通文件夹项目与一个已启用的角色；试运行由受控端口应答，不证明真实 CLI。 */
const seed = async (kernel: EmbeddedKernel, repositoryPath: string) => {
  await mkdir(repositoryPath)
  const projectId = await issue(kernel, {
    type: 'project.create',
    name: '普通文件夹项目',
    repositoryPath,
    defaultBranch: 'main',
  })
  const roleId = await issue(kernel, {
    type: 'role.save',
    expectedVersion: 0,
    name: '核对夹具角色',
    responsibility: '只用于界面核对，不证明真实 CLI。',
    cli: 'codex',
    model: '',
    permission: 'read-only',
  })
  const trial = await issue(kernel, {
    type: 'role.trial',
    roleId,
    projectId,
    expectedRoleVersion: 1,
  })
  const state = await until(kernel, ({ runs }) =>
    runs.some((run) => run.id === trial && run.processState === 'confirmed_ended'),
  )
  const readiness = state.roleReadiness.find((item) => item.roleId === roleId)
  assert.ok(readiness)
  await issue(kernel, {
    type: 'role.setEnabled',
    roleId,
    expectedRoleVersion: 1,
    expectedReadinessVersion: readiness.version,
    enabled: true,
  })
  const taskId = await issue(kernel, {
    type: 'task.create',
    projectId,
    roleId,
    title: '崩溃时仍在运行的任务',
    goal: '受控执行',
    acceptanceCriteria: '受控执行',
  })
  return { projectId, taskId }
}

/**
 * 执行前检查只确认 CLI 文件存在。占位文件排在 PATH 最前，使结果不取决于本机装了什么；
 * 它不能执行，也就不会误调用真实 CLI。
 */
export const placeholderCli = async (directory: string): Promise<NodeJS.ProcessEnv> => {
  const tools = join(directory, 'placeholder-cli')
  await mkdir(tools)
  if (process.platform === 'win32') await writeFile(join(tools, 'codex.exe'), '')
  else await writeFile(join(tools, 'codex'), '#!/bin/sh\nexit 1\n', { mode: 0o755 })
  const path = [tools, process.env.PATH ?? ''].join(delimiter)
  return { PATH: path, Path: path }
}

const answerTrial = async (cwd: string) => {
  const trial = (await readdir(cwd)).find((name) => /^weftpilot-trial-.*\.input\.txt$/.test(name))
  return trial ? { answer: (await readFile(join(cwd, trial), 'utf8')).trim() } : undefined
}

/**
 * 执行登记的是测试自己启动的空闲进程；复制此刻的数据库即等价于应用崩溃而 CLI 仍存活。
 */
export const createCrashedWorkspace = async (directory: string, data: string) => {
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
    detached: process.platform !== 'win32',
    stdio: 'ignore',
    windowsHide: true,
  })
  const stopChild = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const exited = once(child, 'exit')
    child.kill('SIGKILL')
    await exited
  }
  const execute: NonNullable<KernelOptions['execute']> = async (input) => {
    const trial = await answerTrial(input.cwd)
    if (trial) return trial
    input.onProcessStart?.(child.pid!)
    return new Promise((_resolve, reject) => {
      input.signal?.addEventListener('abort', () => reject(new Error('cancelled')), { once: true })
    })
  }
  const source = join(directory, 'seed-data')
  await mkdir(source)
  const kernel = createKernel({ dataDirectory: source, sourceCommit: 'a'.repeat(40), execute })
  const repository = join(directory, 'plain folder')
  try {
    const { projectId, taskId } = await seed(kernel, repository)
    const runId = await issue(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
    await until(kernel, ({ runs }) =>
      runs.some((run) => run.id === runId && run.processState === 'active'),
    )
    await mkdir(join(data, 'kernel'), { recursive: true })
    const database = new DatabaseSync(join(source, 'kernel.sqlite'))
    database.prepare('VACUUM INTO ?').run(join(data, 'kernel/kernel.sqlite'))
    database.close()
    return { projectId, taskId, runId, repository, stopChild }
  } catch (error) {
    await stopChild()
    throw error
  } finally {
    await kernel.shutdown()
  }
}

/** 备份里带有已启用的工作台私聊绑定和一条旧任务，应用标识均为合成值，不连接网络。 */
export const createFeishuBackup = async (directory: string): Promise<string> => {
  const source = join(directory, 'backup-source')
  await mkdir(source)
  const kernel = createKernel({
    dataDirectory: source,
    sourceCommit: 'a'.repeat(40),
    execute: async (input) => (await answerTrial(input.cwd)) ?? { answer: '' },
  })
  try {
    await seed(kernel, join(directory, 'backup folder'))
    await issue(kernel, {
      type: 'feishu.save',
      expectedVersion: 0,
      appId: 'cli_0123456789abcdef',
      tenantKey: 'synthetic-tenant',
      ownerOpenId: 'ou_syntheticowner01',
      chatId: 'oc_syntheticchat01',
      credentialRef: `feishu-${randomUUID()}`,
      enabled: true,
    })
    const targetDirectory = join(directory, 'feishu-backup')
    await send(kernel, { method: 'workspace.backup', backupId: randomUUID(), targetDirectory })
    return targetDirectory
  } finally {
    await kernel.shutdown()
  }
}
