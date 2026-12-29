import { app, ipcMain, shell, type BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { existsSync } from 'node:fs'
import { projectInspectionSchema, runSchema } from '@linepin/agent-team-kernel/protocol'
import type { KernelClient } from '../../../packages/kernel-client/client'
import {
  changedFileInputSchema,
  editorIds,
  type ChangedFileInput,
} from '../../../packages/system-bridge/editor-contract'
import { containedFile, editorLink } from './changed-file-path'
import { parseInput } from './input-validation'

const installedEditors = () =>
  editorIds.flatMap((id) => {
    const name = app.getApplicationNameForProtocol(`${id}://file`)
    return name ? [{ id, name: name.replace(/\.(app|exe)$/i, '') }] : []
  })

/**
 * 只打开某次执行改动过的文件。不交给系统默认程序：脚本和可执行文件会被直接运行，
 * 而内容出自执行者。没有支持的编辑器时，只在文件管理器中定位。
 */
export const registerChangedFileBridge = (options: {
  assertSender: (event: IpcMainInvokeEvent) => BrowserWindow
  client: () => KernelClient
}): void => {
  ipcMain.handle('workflow:editors', (event) => {
    options.assertSender(event)
    return installedEditors()
  })
  ipcMain.handle('workflow:openChangedFile', async (event, raw: unknown) => {
    options.assertSender(event)
    const input = parseInput(changedFileInputSchema, raw)
    const file = await locate(options.client(), input)
    options.assertSender(event)
    if (!file) throw new Error('CHANGED_FILE_MISSING')
    const editors = installedEditors()
    const editor = editors.find((item) => item.id === input.editor) ?? editors[0]
    if (!editor) {
      shell.showItemInFolder(file)
      return { opened: 'folder' }
    }
    await shell.openExternal(editorLink(editor.id, file, input.line))
    return { opened: 'editor' }
  })
}

/** 执行目录已清理时，改动可能已经合并，改在项目目录里找同一路径。 */
const locate = async (
  client: KernelClient,
  input: ChangedFileInput,
): Promise<string | undefined> => {
  const run = runSchema.parse(await client.detail('workspace.run', input.runId))
  if (existsSync(run.workDirectory)) return containedFile(run.workDirectory, input.path)
  const project = projectInspectionSchema.parse(await client.inspectProject(run.projectId))
  return containedFile(project.repositoryPath, input.path)
}
