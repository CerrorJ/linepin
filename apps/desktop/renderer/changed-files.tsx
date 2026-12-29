import type { DiffFile } from './diff-summary'
import { DiffTable } from './diff-table'
import { OpenChangedFile } from './open-changed-file'
import { Icon } from './icon'
import { useI18n } from './preferences'

/** 改动文件列表。只有一个文件时直接展开，省去一次点击。 */
export const ChangedFiles = ({
  files,
  runId,
  reviewing,
}: {
  files: DiffFile[]
  runId: string
  /** 待验收时可以逐行写意见。 */
  reviewing: boolean
}) => {
  const { t } = useI18n()
  return (
    <ul className="change-files" aria-label={t('改动的文件')}>
      {files.map((file) => (
        <li key={file.path}>
          <details open={files.length === 1 && !file.binary}>
            <summary title={file.path}>
              <Icon name="file" />
              <FilePath path={file.path} />
              {file.binary ? (
                <span className="muted">{t('二进制文件')}</span>
              ) : (
                <DiffStat added={file.added} removed={file.removed} />
              )}
            </summary>
            <OpenChangedFile file={file} runId={runId} />
            <DiffTable file={file} reviewRunId={reviewing ? runId : undefined} />
          </details>
        </li>
      ))}
    </ul>
  )
}

export const DiffStat = ({ added, removed }: { added: number; removed: number }) => (
  <span className="change-file-stat">
    <span className="added">+{added}</span>
    <span className="removed">−{removed}</span>
  </span>
)

/** 文件名优先可见，目录弱化并在过长时先省略。 */
const FilePath = ({ path }: { path: string }) => {
  const split = path.lastIndexOf('/') + 1
  return (
    <span className="change-file-path">
      {split > 0 && <span className="change-file-directory">{path.slice(0, split)}</span>}
      <span>{path.slice(split)}</span>
    </span>
  )
}
