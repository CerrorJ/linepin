import type { DiffFile } from './diff-summary'
import { diffRows, type DiffRow } from './diff-rows'
import { Icon } from './icon'
import { useI18n } from './preferences'

/** 改动文件列表。只有一个文件时直接展开，省去一次点击。 */
export const ChangedFiles = ({ files }: { files: DiffFile[] }) => {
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
            <DiffTable file={file} />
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

const marks: Record<DiffRow['kind'], string> = {
  added: '+',
  removed: '−',
  context: '',
  hunk: '',
  note: '',
}

const DiffTable = ({ file }: { file: DiffFile }) => {
  const { t } = useI18n()
  return (
    <div
      className="change-diff"
      tabIndex={0}
      role="region"
      aria-label={`${t('改动')} ${file.path}`}
    >
      <table>
        <tbody>
          {diffRows(file).map((row, index) => (
            <tr key={index} data-kind={row.kind}>
              <td className="diff-line">{row.before}</td>
              <td className="diff-line">{row.after}</td>
              <td className="diff-mark">{marks[row.kind]}</td>
              <td className="diff-text">{row.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
