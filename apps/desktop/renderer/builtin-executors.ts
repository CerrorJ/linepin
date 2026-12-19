import { useEffect, useRef } from 'react'
import type { RoleVersion, WorkspaceSnapshot } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { executorClis, type ExecutorCli } from './default-executors'
import { cliInstalled } from './use-cli-detection'
import { sendCommand } from './command-sender'

const storageKey = 'linepin.builtin-executors'

/** 只供测试关闭：默认 E2E 不让本机已安装的 CLI 改变测试里的成员列表。 */
const automatic = (): boolean => {
  try {
    return localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

export const isBuiltin = (role: Pick<RoleVersion, 'builtin'>): boolean => Boolean(role.builtin)

export const missingBuiltins = (
  state: Pick<WorkspaceSnapshot, 'roles'>,
  clis: ExecutorCli[],
): ExecutorCli[] => clis.filter((cli) => !state.roles.some((role) => role.builtin === cli))

/** 内核按 CLI 幂等创建；本机找不到 CLI 时内核会拒绝，因此只提交已检测到的 CLI。 */
export const ensureBuiltins = async (actions: WorkspaceActions, clis: ExecutorCli[]) => {
  for (const cli of clis) await actions.execute({ type: 'role.ensureBuiltin', cli })
}

/**
 * 启动时的后台准备不走共享的提交状态：不能让正在打开的对话框变为忙碌或清掉其中的错误提示。
 * 失败时保持安静，所有者仍可在新对话里点“检测并准备”看到原因。
 */
const ensureQuietly = async (actions: WorkspaceActions, clis: ExecutorCli[]) => {
  if (!clis.length) return
  for (const cli of clis)
    await sendCommand({ type: 'role.ensureBuiltin', cli }, crypto.randomUUID()).catch(
      () => undefined,
    )
  await actions.refresh()
}

/**
 * 常驻在工作区外壳：首次读到工作空间后检测本机 CLI，为找到的每个 CLI 准备内置执行者。
 * 每次启动只检测一次；之后安装的 CLI 可在新对话的“检测并准备”中补上。
 */
export const BuiltinExecutorRunner = ({ actions }: { actions: WorkspaceActions }) => {
  const attempted = useRef(false)
  const state = actions.state
  useEffect(() => {
    if (!state || attempted.current || !automatic()) return
    attempted.current = true
    const missing = missingBuiltins(state, executorClis)
    void (async () => {
      const installed: ExecutorCli[] = []
      for (const cli of missing) if (await cliInstalled(cli)) installed.push(cli)
      // 探针需要真实启动进程；提交前再读一次开关，测试在窗口打开后才写入它。
      if (automatic()) await ensureQuietly(actions, installed)
    })()
  }, [state, actions])
  return null
}
