import { ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { projectInspectionSchema } from '@linepin/agent-team-kernel/protocol'
import type { KernelClient } from '../../../packages/kernel-client/client'
import { parseInput } from './input-validation'

const inputSchema = z.object({ projectId: z.string().uuid() }).strict()

/** 只打开内核登记的项目目录：渲染层只给项目 ID，路径由内核查询结果提供。 */
export const registerProjectFolderBridge = (options: {
  assertSender: (event: IpcMainInvokeEvent) => BrowserWindow
  client: () => KernelClient
}): void => {
  ipcMain.handle('workflow:openProjectFolder', async (event, raw: unknown) => {
    options.assertSender(event)
    const input = parseInput(inputSchema, raw)
    const result = projectInspectionSchema.safeParse(
      await options.client().inspectProject(input.projectId),
    )
    if (!result.success || result.data.projectId !== input.projectId)
      throw new Error('COMMAND_RESULT_UNCERTAIN')
    options.assertSender(event)
    // openPath 返回空字符串表示成功，否则是系统给出的错误说明。
    if (await shell.openPath(result.data.repositoryPath))
      throw new Error('PROJECT_FOLDER_OPEN_FAILED')
    return { opened: true }
  })
}
