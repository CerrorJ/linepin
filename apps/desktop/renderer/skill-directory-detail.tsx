import type { SkillListing } from '@linepin/agent-team-kernel/protocol'
import { CreateDialog } from './create-dialog'
import { useI18n } from './preferences'
import type { SkillCatalogEntry } from './skill-catalog'
import { downloadedEntry, type SkillRepository } from './skill-directory'
import { installCount } from './skill-counts'
import { SubmissionError } from './submission-error'
import { useDirectoryDownload } from './use-directory-download'
import type { WorkspaceActions } from './use-workspace'

interface DetailProps {
  group: SkillRepository
  entries: SkillCatalogEntry[]
  actions: WorkspaceActions
  select: (id: string) => void
  dismiss: () => void
}

export const SkillDirectoryDetail = ({ dismiss, ...props }: DetailProps) => (
  <CreateDialog title="选择技能" error="" autoOpen hideTrigger closeIcon onClosed={dismiss}>
    {(close) => (
      <RepositorySkills
        {...props}
        select={(id) => {
          close()
          props.select(id)
        }}
      />
    )}
  </CreateDialog>
)

const RepositorySkills = ({ group, entries, actions, select }: Omit<DetailProps, 'dismiss'>) => {
  const { t } = useI18n()
  const { download, pending, failure } = useDirectoryDownload(actions)
  return (
    <>
      <p>{group.label}</p>
      <p className="field-note">{t('下载后可查看完整技能说明、许可证原文和文件清单。')}</p>
      <ul className="skill-directory-list">
        {group.skills.map((listing) => {
          const existing = downloadedEntry(entries, listing)
          return (
            <SkillRow
              key={listing.name}
              listing={listing}
              label={existing ? '查看已有版本' : '下载预览'}
              pending={pending === listing.name}
              disabled={!existing && (!!pending || actions.busy)}
              error={failure?.name === listing.name ? failure.message || actions.error : ''}
              act={() => {
                if (existing) return select(existing.id)
                void download(listing).then((id) => id && select(id))
              }}
            />
          )
        })}
      </ul>
    </>
  )
}

const SkillRow = ({
  listing,
  label,
  pending,
  disabled,
  error,
  act,
}: {
  listing: SkillListing
  label: string
  pending: boolean
  disabled: boolean
  error: string
  act: () => void
}) => {
  const { t, language } = useI18n()
  return (
    <li>
      <div>
        <strong>{listing.name}</strong>
        <small>{installCount(listing.installs, language, t)}</small>
      </div>
      <button
        type="button"
        aria-label={`${t(label)} ${listing.name}`}
        disabled={disabled}
        onClick={act}
      >
        {t(pending ? '正在定位并下载' : label)}
      </button>
      <SubmissionError message={error} />
    </li>
  )
}
