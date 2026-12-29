import { z } from 'zod'

/** 本机系统行为的偏好；开机启动由系统保存，不在此重复记录。 */
export const desktopPreferencesSchema = z
  .object({ keepAwake: z.boolean(), checkUpdates: z.boolean() })
  .strict()

export const desktopPreferencesUpdateSchema = desktopPreferencesSchema
  .extend({ openAtLogin: z.boolean() })
  .partial()
  .strict()

export const desktopStatusSchema = desktopPreferencesSchema
  .extend({
    openAtLogin: z.boolean(),
    /** 开发版与 Linux 不能登记为登录项。 */
    loginSupported: z.boolean(),
  })
  .strict()

export const kernelStatusSchema = z
  .object({
    state: z.enum(['running', 'restarting', 'failed']),
    /** 本次打开应用后，内核意外退出并重新启动的次数。 */
    restarts: z.number().int().nonnegative(),
  })
  .strict()

export const updateStatusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.enum(['unknown', 'latest', 'unpublished', 'failed']) }).strict(),
  z.object({ state: z.literal('available'), version: z.string().max(50) }).strict(),
])

export const linkInputSchema = z
  .object({
    url: z.url({ protocol: /^https?$/ }).max(4096),
    language: z.enum(['zh-CN', 'en']),
  })
  .strict()

export const menuActionSchema = z.enum(['create', 'settings'])

export type DesktopPreferences = z.infer<typeof desktopPreferencesSchema>
export type DesktopPreferencesUpdate = z.infer<typeof desktopPreferencesUpdateSchema>
export type KernelStatus = z.infer<typeof kernelStatusSchema>
export type UpdateStatus = z.infer<typeof updateStatusSchema>
export type LinkInput = z.infer<typeof linkInputSchema>
export type MenuAction = z.infer<typeof menuActionSchema>

/** 页面能触发的系统操作；网址以外不接受路径、命令或任意通道名。 */
export interface DesktopBridge {
  status(): Promise<unknown>
  save(input: DesktopPreferencesUpdate): Promise<unknown>
  kernel(): Promise<unknown>
  restartKernel(): Promise<unknown>
  update(): Promise<unknown>
  checkUpdate(): Promise<unknown>
  openRelease(): Promise<void>
  openFeedback(): Promise<void>
  openLink(input: LinkInput): Promise<unknown>
}
