import { useState } from 'react'
import { changedFileResultSchema } from '../../../packages/system-bridge/editor-contract'
import { workflow } from './desktop-api'
import type { DiffFile } from './diff-summary'
import { diffRows } from './diff-rows'
import { readEditor } from './editor-preference'
import { useI18n } from './preferences'

/** 打开执行目录里的实际文件，定位到第一处改动。 */
export const OpenChangedFile = ({ file, runId }: { file: DiffFile; runId: string }) => {
  const { t } = useI18n()
  const [status, setStatus] = useState<{ text: string; failed: boolean }>()
  const open = async () => {
    setStatus(undefined)
    const line = diffRows(file).find((row) => row.kind === 'added')?.after
    const editor = readEditor()
    try {
      const { opened } = changedFileResultSchema.parse(
        await workflow().openChangedFile({
          runId,
          path: file.path,
          ...(line ? { line } : {}),
          ...(editor ? { editor } : {}),
        }),
      )
      if (opened === 'folder')
        setStatus({ text: '没有找到支持的编辑器，已在文件夹中显示。', failed: false })
    } catch {
      setStatus({ text: '无法打开这个文件，它可能已被删除或移动。', failed: true })
    }
  }
  return (
    <div className="change-file-tools">
      {status && <p role={status.failed ? 'alert' : 'status'}>{t(status.text)}</p>}
      <button type="button" className="quiet" onClick={() => void open()}>
        {t('在编辑器中打开')}
      </button>
    </div>
  )
}
