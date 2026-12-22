import type { SkillCatalogEntry } from './skill-catalog'
import { Icon } from './icon'
import { useI18n } from './preferences'
import { marketPresetForEntry } from './skill-market-sources'

const skillCatalogStatus = (entry: SkillCatalogEntry): string => {
  if (entry.installed) return entry.installed.available ? '已安装' : '已卸载，历史保留'
  const state = entry.imported?.state
  if (state === 'failed') return '导入失败'
  if (state === 'preview_ready') return '待确认安装'
  if (state === 'activating') return '正在安装并核对'
  if (state === 'fetching') return '正在下载并校验'
  return '等待下载'
}

export const SkillCatalogCard = ({
  entry,
  bindings,
  open,
}: {
  bindings?: string[]
  entry: SkillCatalogEntry
  open: () => void
}) => {
  const { t, language } = useI18n()
  const summary = marketPresetForEntry(entry)?.summary[language === 'en' ? 1 : 0]
  return (
    <article className="skill-catalog-card" data-catalog-id={entry.id}>
      <div className="skill-card-heading">
        <span className="avatar" data-tone="5">
          <Icon name="spark" />
        </span>
        <div>
          <h2>{entry.package?.name ?? entry.directory}</h2>
          <small>{entry.source.name}</small>
        </div>
        <SkillStatus entry={entry} />
      </div>
      <p className="skill-card-description">
        {entry.imported?.failureCode
          ? t(entry.imported.failureCode)
          : (summary ?? entry.package?.description ?? t('下载完成后可核对完整说明和许可证。'))}
      </p>
      <div className="skill-card-bottom">
        <BindingLabel names={bindings} />
        <button onClick={open}>{t('查看详情')}</button>
      </div>
    </article>
  )
}

const SkillStatus = ({ entry }: { entry: SkillCatalogEntry }) => {
  const { t } = useI18n()
  const tone = entry.imported?.state === 'failed' ? 'error' : undefined
  return (
    <span className="badge" data-tone={tone}>
      {t(skillCatalogStatus(entry))}
    </span>
  )
}

const BindingLabel = ({ names: bindings }: { names: string[] | undefined }) => {
  const { t } = useI18n()
  return (
    <small>
      {bindings
        ? bindings.length
          ? t('已绑定角色') + ' · ' + bindings.join('、')
          : t('尚未绑定角色')
        : t('固定来源与版本')}
    </small>
  )
}
