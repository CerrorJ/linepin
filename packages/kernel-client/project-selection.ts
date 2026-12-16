import { z } from 'zod'

const selectedFolder = z
  .object({
    ticket: z.string().uuid(),
    git: z.boolean().default(true),
    directory: z.string().min(1),
    name: z.string().min(1),
    defaultBranch: z.string(),
    currentBranch: z.string().nullable(),
  })
  .strict()

export type ProjectFolder = z.infer<typeof selectedFolder>

export const parseProjectFolder = (value: unknown): ProjectFolder | null => {
  if (value === null) return null
  const result = selectedFolder.safeParse(value)
  if (!result.success) throw new Error('COMMAND_RESULT_UNCERTAIN')
  return result.data
}
