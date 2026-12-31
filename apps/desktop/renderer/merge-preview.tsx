import { useState, useEffect } from 'react'
import { mergePreviewSchema } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { useI18n } from './preferences'
import { parseUnifiedDiff } from './diff-summary'
import { DiffTable } from './diff-table'
import { DiffStat } from './changed-files'

type Preview = ReturnType<typeof mergePreviewSchema.parse>

export const useMergePreview = (id: string) => {
  const [result, setResult] = useState<{ preview?: Preview; error?: string }>({})
  useEffect(() => {
    let active = true
    void workflow()
      .mergePreview(id)
      .then((raw) => {
        const preview = mergePreviewSchema.parse(raw)
        if (active) setResult({ preview })
      })
      .catch((reason) => {
        if (active)
          setResult({
            error:
              reason instanceof Error && reason.message.includes('MERGE_CONFLICT')
                ? 'MERGE_CONFLICT'
                : '无法生成合并预览，请核对分支和交付后重试。',
          })
      })
    return () => {
      active = false
    }
  }, [id])
  return result
}

export const MergeChanges = ({ preview, error }: ReturnType<typeof useMergePreview>) => {
  const { t } = useI18n()
  if (error) return <p role="alert">{t(error)}</p>
  if (!preview) return <p role="status">{t('正在计算全部改动…')}</p>
  if (!preview.diff) return <p>{t('目标分支已包含这些改动。')}</p>
  const files = parseUnifiedDiff(preview.diff)
  return (
    <section className="merge-preview">
      <strong>
        {t('将合入的全部改动')} · {files.length}
      </strong>
      {files.map((file) => (
        <details key={file.path}>
          <summary>
            {file.path} <DiffStat added={file.added} removed={file.removed} />
          </summary>
          {file.binary ? t('二进制文件') : <DiffTable file={file} />}
        </details>
      ))}
      <details open={!files.length}>
        <summary>{t('原始差异')}</summary>
        <pre>{preview.diff}</pre>
      </details>
    </section>
  )
}
