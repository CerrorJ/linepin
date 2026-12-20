import { projectFeishuInputSchema } from '@linepin/agent-team-kernel/protocol'
import { parseInput } from './input-validation'
import { ipcMain, shell } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import type { KernelClient } from '../../../packages/kernel-client/client'
import type { FeishuVault } from './feishu-vault'
import { prepareFeishuSubmission } from './feishu-submission'

/** 固定命名操作与固定官方控制台地址；不允许页面提供 API 地址或外部链接。 */
export const registerFeishuBridge = (options: {
  assertSender: (event: IpcMainInvokeEvent) => unknown
  client: () => KernelClient
  vault: () => FeishuVault
}): void => {
  ipcMain.handle('workflow:projectFeishu', (event, raw: unknown) => {
    options.assertSender(event)
    return options.client().projectFeishu(parseInput(projectFeishuInputSchema, raw))
  })
  ipcMain.handle('workflow:openProjectTopic', async (event, raw: unknown) => {
    options.assertSender(event)
    const { projectId, taskId } = parseInput(
      z.object({ projectId: z.string().uuid(), taskId: z.string().uuid() }).strict(),
      raw,
    )
    const status = await options.client().projectFeishu({ action: 'status', projectId })
    const topic = status.topics.find((item) => item.taskId === taskId)
    if (!status.group || !topic?.messageId) throw new Error('FEISHU_NOT_CONFIGURED')
    // 仅打开飞书返回的官方消息链接。旧群没有消息链接时只定位到群。
    const group =
      'https://applink.feishu.cn/client/chat/open?openChatId=' +
      encodeURIComponent(status.group.chatId)
    const link = topic.link?.startsWith('https://applink.feishu.cn/client/') ? topic.link : group
    await shell.openExternal(link)
  })
  const operations = {
    connectFeishu: 'feishu.connect',
    disconnectFeishu: 'feishu.disconnect',
    feishuStatus: 'feishu.status',
  } as const
  for (const [name, method] of Object.entries(operations))
    ipcMain.handle(`workflow:${name}`, (event) => {
      options.assertSender(event)
      return options.client().request(method)
    })
  ipcMain.handle('workflow:saveFeishu', async (event, raw: unknown) => {
    options.assertSender(event)
    const parsed = z
      .object({ key: z.string().uuid(), input: z.record(z.string(), z.unknown()) })
      .strict()
      .safeParse(raw)
    if (!parsed.success) throw new Error('VALIDATION_FAILED')
    const input = parsed.data
    const command = await prepareFeishuSubmission({ ...input, vault: options.vault() })
    return options.client().command(command, input.key)
  })
  ipcMain.handle('workflow:openFeishuConsole', async (event) => {
    options.assertSender(event)
    await shell.openExternal('https://open.feishu.cn/app')
  })
}
