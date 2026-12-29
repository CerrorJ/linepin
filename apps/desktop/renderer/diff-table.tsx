import { Fragment, useState, type FormEvent } from 'react'
import type { DiffFile } from './diff-summary'
import { diffRows, type DiffRow } from './diff-rows'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { useReviewNotes } from './review-notes'
import type { ReviewNote } from './review-notes-text'
import './diff-table.css'

const marks: Record<DiffRow['kind'], string> = {
  added: '+',
  removed: '−',
  context: '',
  hunk: '',
  note: '',
}

/** reviewRunId 存在时可以逐行写意见；历史改动只读。 */
export const DiffTable = ({
  file,
  reviewRunId,
}: {
  file: DiffFile
  reviewRunId?: string | undefined
}) => {
  const { t } = useI18n()
  const store = useReviewNotes()
  const [editing, setEditing] = useState<number>()
  const notes = reviewRunId ? store.read(reviewRunId).filter((note) => note.path === file.path) : []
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
            <Fragment key={index}>
              <DiffLine row={row} comment={reviewRunId ? () => setEditing(index) : undefined} />
              {reviewRunId &&
                notes
                  .filter((note) => note.row === index)
                  .map((note) => (
                    <SavedNote
                      key={note.id}
                      note={note}
                      remove={() => store.remove(reviewRunId, note.id)}
                    />
                  ))}
              {reviewRunId && editing === index && (
                <NoteEditor
                  cancel={() => setEditing(undefined)}
                  save={(text) => {
                    store.add(reviewRunId, { ...lineNote(file, row, index), text })
                    setEditing(undefined)
                  }}
                />
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const lineNote = (file: DiffFile, row: DiffRow, index: number) => ({
  path: file.path,
  row: index,
  line: row.after ?? row.before,
  removed: row.kind === 'removed',
  code: row.text,
})

const DiffLine = ({ row, comment }: { row: DiffRow; comment: (() => void) | undefined }) => {
  const { t } = useI18n()
  const line = row.after ?? row.before
  return (
    <tr data-kind={row.kind}>
      <td className="diff-line">{row.before}</td>
      <td className="diff-line">{row.after}</td>
      <td className="diff-mark">
        {marks[row.kind]}
        {comment && line !== undefined && (
          <button
            type="button"
            className="diff-comment"
            aria-label={t('评论第 N 行').replace('N', String(line))}
            title={t('评论这一行')}
            onClick={comment}
          >
            <Icon name="plus" size={12} />
          </button>
        )}
      </td>
      <td className="diff-text">{row.text}</td>
    </tr>
  )
}

const SavedNote = ({ note, remove }: { note: ReviewNote; remove: () => void }) => {
  const { t } = useI18n()
  return (
    <tr className="diff-note">
      <td colSpan={4}>
        <div>
          <p className="preserve-text">{note.text}</p>
          <button type="button" className="quiet" onClick={remove}>
            {t('删除')}
          </button>
        </div>
      </td>
    </tr>
  )
}

const NoteEditor = ({ save, cancel }: { save: (text: string) => void; cancel: () => void }) => {
  const { t } = useI18n()
  const [text, setText] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim()) save(text.trim())
  }
  return (
    <tr className="diff-note">
      <td colSpan={4}>
        <form
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            cancel()
          }}
        >
          <textarea
            autoFocus
            rows={2}
            maxLength={2000}
            aria-label={t('对这一行的意见')}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit" disabled={!text.trim()}>
            {t('添加意见')}
          </button>
          <button type="button" className="quiet" onClick={cancel}>
            {t('取消')}
          </button>
        </form>
      </td>
    </tr>
  )
}
