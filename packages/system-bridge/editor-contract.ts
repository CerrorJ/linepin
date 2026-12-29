import { z } from 'zod'

/** 都支持以自己的链接协议打开指定文件和行；不使用系统默认程序，见 changed-file-bridge。 */
export const editorIds = ['vscode', 'cursor', 'windsurf', 'zed'] as const
export const editorSchema = z.enum(editorIds)

export const editorListSchema = z.array(
  z.object({ id: editorSchema, name: z.string().min(1).max(200) }).strict(),
)

export const changedFileInputSchema = z
  .object({
    runId: z.string().uuid(),
    /** 差异里的仓库内相对路径，由宿主核对没有越出执行目录。 */
    path: z.string().min(1).max(4096),
    line: z.number().int().positive().max(10_000_000).optional(),
    editor: editorSchema.optional(),
  })
  .strict()

export const changedFileResultSchema = z.object({ opened: z.enum(['editor', 'folder']) }).strict()

export type EditorId = z.infer<typeof editorSchema>
export type ChangedFileInput = z.infer<typeof changedFileInputSchema>
