import { randomUUID } from 'node:crypto'
import {
  dialog,
  ipcMain,
  type BrowserWindow,
  type IpcMainInvokeEvent,
  type WebFrameMain,
} from 'electron'
import { z } from 'zod'
import { businessCommandSchema, projectSettingsFields } from '@weftpilot/agent-team-kernel/protocol'
import type { KernelClient } from '../../../packages/kernel-client/client'
import { assertSelectionCurrent, inspectSelectedGitFolder } from './selected-git-folder'
import { parseInput } from './input-validation'

const creationSchema = z
  .object({
    key: z.string().uuid(),
    input: z
      .object({
        ticket: z.string().uuid(),
        name: z.string().trim().min(1).max(200),
        defaultBranch: z.string().trim().min(1).max(200),
        ...projectSettingsFields,
      })
      .strict(),
  })
  .strict()

interface Selection {
  frame: WebFrameMain
  ticket: string
  directory: string
  submittedKey?: string
  submitting?: boolean
}

/** 系统选择器绑定可用目录；渲染进程只能提交该窗口最近确认的票据。 */
export const registerProjectPickerBridge = (options: {
  client: () => KernelClient
  assertSender: (event: IpcMainInvokeEvent) => BrowserWindow
}): void => {
  const selections = new WeakMap<BrowserWindow, Selection>()
  const picking = new WeakSet<BrowserWindow>()
  ipcMain.handle('workflow:selectProjectFolder', async (event, language: unknown) => {
    const window = options.assertSender(event)
    const locale = parseInput(z.enum(['zh-CN', 'en']), language)
    if (picking.has(window)) throw new Error('PROJECT_SELECTION_BUSY')
    picking.add(window)
    try {
      const frame = event.senderFrame
      const preview = await chooseProjectFolder(window, locale)
      if (!preview) return null
      options.assertSender(event)
      if (!frame || event.senderFrame !== frame) throw new Error('PROJECT_SELECTION_STALE')
      const ticket = randomUUID()
      selections.set(window, { directory: preview.directory, ticket, frame })
      return { ...preview, ticket }
    } finally {
      picking.delete(window)
    }
  })
  ipcMain.handle('workflow:createProject', async (event, raw: unknown) => {
    const window = options.assertSender(event)
    const {
      key,
      input: { ticket, ...fields },
    } = parseInput(creationSchema, raw)
    const selected = selections.get(window)
    if (
      !selected ||
      selected.frame !== event.senderFrame ||
      selected.ticket !== ticket ||
      (selected.submittedKey && selected.submittedKey !== key)
    )
      throw new Error('PROJECT_SELECTION_STALE')
    return submitProject(selected, fields, key, options.client())
  })
}

const chooseProjectFolder = async (window: BrowserWindow, locale: 'zh-CN' | 'en') => {
  const selected = await dialog.showOpenDialog(window, {
    title: locale === 'en' ? 'Choose a Git repository' : '选择项目 Git 仓库根目录',
    properties: ['openDirectory'],
  })
  if (selected.canceled || !selected.filePaths[0]) return null
  return inspectSelectedGitFolder(selected.filePaths[0])
}

const submitProject = async (
  selected: Selection,
  fields: Omit<z.infer<typeof creationSchema>['input'], 'ticket'>,
  key: string,
  client: KernelClient,
) => {
  if (selected.submitting) throw new Error('PROJECT_SELECTION_BUSY')
  if (!selected.submittedKey) assertSelectionCurrent(selected.directory)
  const command = parseInput(businessCommandSchema, {
    ...fields,
    type: 'project.create',
    repositoryPath: selected.directory,
  })
  selected.submitting = true
  try {
    const result = await client.command(command, key)
    selected.submittedKey = key
    return result
  } finally {
    selected.submitting = false
  }
}
