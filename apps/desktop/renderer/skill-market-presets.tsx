import { useRef, useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import type { SkillCatalogEntry } from './skill-catalog'
import { useI18n } from './preferences'
import { NavigationIcon } from './navigation-icon'
import type { MarketPreset, MarketSource } from './skill-market-sources'
import { latestVersions } from './object-versions'

const sameSource = (source: SkillCatalogEntry['source'], preset: MarketSource) =>
  source.repository.toLowerCase() === preset.repository && source.commit === preset.commit

export const useMarketPresets = (actions: WorkspaceActions) => {
  const active = useRef(false)
  const [loading, setLoading] = useState(false)
  const request = async (preset: MarketPreset) => {
    if (active.current || actions.busy) return
    active.current = true
    setLoading(true)
    try {
      const source = await resolveSource(actions, preset.source)
      if (!source) return
      const preview = await actions.execute({
        type: 'skill.import',
        sourceId: source.id,
        sourceVersion: source.version,
        directory: preset.directory,
        licensePath: preset.licensePath,
      })
      return preview?.id
    } finally {
      active.current = false
      setLoading(false)
    }
  }
  return { request, loading }
}

/** 一个仓库快照供多项技能复用；目录升级时追加来源版本，旧预览仍使用当时的提交。 */
const resolveSource = async (actions: WorkspaceActions, preset: MarketSource) => {
  const sources = actions.state?.skillSources ?? []
  const existing = sources.find((source) => sameSource(source, preset))
  if (existing) return existing
  const current = latestVersions(sources).find((source) => source.id === preset.id)
  const expectedVersion = current?.version ?? 0
  const result = await actions.execute({
    type: 'skill.source.save',
    id: preset.id,
    expectedVersion,
    name: preset.name,
    repository: preset.repository,
    commit: preset.commit,
  })
  return result && { id: result.id, version: expectedVersion + 1 }
}

export const MarketPresetCard = ({
  preset,
  select,
}: {
  preset: MarketPreset
  select: () => void
}) => {
  const { t, language } = useI18n()
  return (
    <article className="skill-catalog-card" data-market-preset={preset.directory}>
      <div className="skill-card-heading">
        <span className="skill-catalog-icon">
          <NavigationIcon name="skills" />
        </span>
        <div>
          <h2>{preset.title}</h2>
          <small>{t(preset.source.label ?? preset.source.name)}</small>
        </div>
      </div>
      <p className="skill-card-description">{preset.summary[language === 'en' ? 1 : 0]}</p>
      <div className="skill-card-bottom">
        <small>{preset.license}</small>
        <button type="button" onClick={select}>
          {t('查看详情')}
        </button>
      </div>
    </article>
  )
}
