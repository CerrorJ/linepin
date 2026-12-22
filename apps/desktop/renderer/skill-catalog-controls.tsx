import type { SkillSource } from '@linepin/agent-team-kernel/protocol'
import { latestVersions } from './object-versions'
import { useI18n } from './preferences'
import { skillSourceLabel } from './skill-source-label'
import { marketSources } from './skill-market-sources'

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
      {!filter.installed && (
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
          placeholder={t('搜索技能…')}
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
  const saved = latestVersions(sources).filter(
    (source) =>
      !marketSources.some(
        (preset) =>
          preset.id === source.id && preset.repository === source.repository.toLowerCase(),
      ),
  )
  return (
    <label className="skill-catalog-source">
      <span className="visually-hidden">{t('筛选技能源')}</span>
      <select value={selected} onChange={(event) => change(event.target.value)}>
        <option value="">{t('全部来源')}</option>
        <optgroup label={t('公开来源')}>
          {marketSources.map((source) => (
            <option key={source.id} value={source.repository}>
              {t(source.label ?? source.name)}
            </option>
          ))}
        </optgroup>
        {saved.length > 0 && (
          <optgroup label={t('已添加的来源')}>
            {saved.map((source) => (
              <option key={source.id} value={source.id}>
                {skillSourceLabel(source, saved)}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}
