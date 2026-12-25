import type { SkillSource } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { skillSourceLabel } from './skill-source-label'

export interface SkillCatalogFilter {
  installed: boolean
  query: string
  source: string
}

export const SkillCatalogControls = ({
  filter,
  change,
  sources,
}: {
  filter: SkillCatalogFilter
  change: (filter: SkillCatalogFilter) => void
  sources: SkillSource[]
}) => {
  const { t } = useI18n()
  return (
    <div className="skill-catalog-toolbar">
      <div className="skill-catalog-tabs" aria-label={t('技能视图')}>
        <button
          type="button"
          className="tab"
          aria-pressed={filter.installed}
          onClick={() => change({ ...filter, installed: true, source: '' })}
        >
          {t('本机技能')}
        </button>
        <button
          type="button"
          className="tab"
          aria-pressed={!filter.installed}
          onClick={() => change({ ...filter, installed: false, source: '' })}
        >
          {t('添加技能')}
        </button>
      </div>
      {!filter.installed && sources.length > 0 && (
        <SkillSourceFilter
          sources={sources}
          selected={filter.source}
          change={(source) => change({ ...filter, source })}
        />
      )}
      <label className="skill-catalog-search">
        <span className="visually-hidden">{t('搜索技能')}</span>
        <input
          type="search"
          value={filter.query}
          placeholder={t(filter.installed ? '搜索技能…' : '搜索公开技能，如 pdf、react')}
          onChange={(event) => change({ ...filter, query: event.target.value })}
        />
      </label>
    </div>
  )
}

const SkillSourceFilter = ({
  sources,
  selected,
  change,
}: {
  sources: SkillSource[]
  selected: string
  change: (id: string) => void
}) => {
  const { t } = useI18n()
  const saved = latestVersions(sources)
  return (
    <label className="skill-catalog-source">
      <span className="visually-hidden">{t('筛选技能源')}</span>
      <select value={selected} onChange={(event) => change(event.target.value)}>
        <option value="">{t('全部来源')}</option>
        {saved.map((source) => (
          <option key={source.id} value={source.id}>
            {skillSourceLabel(source, saved)}
          </option>
        ))}
      </select>
    </label>
  )
}
