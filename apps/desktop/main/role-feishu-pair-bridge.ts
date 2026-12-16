import { ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { roleFeishuInputSchema } from '@linepin/agent-team-kernel/protocol'
import type { KernelClient } from '../../../packages/kernel-client/client'
import { parseInput } from './input-validation'

const idSchema = z.string().uuid()
const statusSchema = z.object({
  phase: z.enum(['starting', 'authorize', 'message', 'verified', 'failed', 'expired']),
  url: z.string().url().optional(),
  appId: roleFeishuInputSchema.shape.appId.optional(),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
})
const identity = roleFeishuInputSchema
  .omit({ credentialRef: true, enabled: true })
  .extend({ secret: z.string().min(1).max(16384) })
  .strict()

export const registerRoleFeishuPairBridge = (options: {
  assertSender: (event: IpcMainInvokeEvent) => unknown
  client: () => KernelClient
}): void => {
  let opened: { id: string; url: string } | undefined
  ipcMain.handle('workflow:startRoleFeishuPair', (event, value: unknown) => {
    options.assertSender(event)
    opened = undefined
    const name = parseInput(z.string().trim().min(1).max(80), value)
    return options.client().pairFeishu({ method: 'feishu.pair.start', name })
  })
  ipcMain.handle('workflow:cancelRoleFeishuPair', (event, value: unknown) => {
    options.assertSender(event)
    const id = parseInput(idSchema, value)
    return options.client().pairFeishu({ method: 'feishu.pair.cancel', id })
  })
  ipcMain.handle('workflow:roleFeishuPairStatus', async (event, value: unknown) => {
    options.assertSender(event)
    const id = parseInput(idSchema, value)
    const status = statusSchema.parse(
      await options.client().pairFeishu({ method: 'feishu.pair.status', id }),
    )
    const url = pairingUrl(status)
    if (url && (opened?.id !== id || opened.url !== url)) {
      opened = { id, url }
      try {
        await shell.openExternal(url)
      } catch {
        if (opened?.id === id && opened.url === url) opened = undefined
        throw new Error('FEISHU_PAIR_OPEN_FAILED')
      }
    }
    return { phase: status.phase, code: status.code }
  })
}

const pairingUrl = (status: z.infer<typeof statusSchema>): string | undefined => {
  if (status.phase === 'message' && status.appId)
    return 'https://applink.feishu.cn/client/bot/open?appId=' + encodeURIComponent(status.appId)
  if (status.phase !== 'authorize' || !status.url) return
  const url = new URL(status.url)
  if (!isOfficialFeishuUrl(url)) throw new Error('FEISHU_PAIR_OPEN_FAILED')
  return url.href
}

const isOfficialFeishuUrl = (url: URL): boolean =>
  url.protocol === 'https:' &&
  (url.hostname === 'feishu.cn' || url.hostname.endsWith('.feishu.cn')) &&
  !url.username &&
  !url.password &&
  !url.port

export const preparePairingInput = async (client: KernelClient, input: Record<string, unknown>) => {
  const { feishuPairingId, ...fields } = input
  if (feishuPairingId === undefined) return fields
  if (input.feishu !== undefined || input.feishuSecret !== undefined)
    throw new Error('VALIDATION_FAILED')
  const pairingId = parseInput(idSchema, feishuPairingId)
  const { secret, ...connection } = identity.parse(
    await client.pairFeishu({ method: 'feishu.pair.credentials', id: pairingId }),
  )
  return { ...fields, feishu: { ...connection, enabled: true }, feishuSecret: secret }
}
