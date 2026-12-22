import { useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import { EmptyState } from './empty-state'
import { filterSkillCatalog, type SkillCatalogEntry } from './skill-catalog'
import type { SkillCatalogFilter } from './skill-catalog-controls'
import { SkillCatalogCard } from './skill-catalog-card'
import { marketPresets, presetMatchesEntry, type MarketPreset } from './skill-market-sources'
import { MarketPresetCard, useMarketPresets } from './skill-market-presets'
import { MarketSkillDetail } from './market-skill-detail'

export const MarketSkillResults = ({
  entries,
  filter,
  select,
  actions,
}: {
  entries: SkillCatalogEntry[]
  filter: SkillCatalogFilter
  select: (id: string) => void
  actions: WorkspaceActions
}) => {
  const [preview, setPreview] = useState<MarketPreset>()
  const { request, loading } = useMarketPresets(actions)
  const presets = matchingPresets(entries, filter)
  const visible = filterSkillCatalog(entries, filter)
  return (
    <>
      <MarketGrid presets={presets} entries={visible} openPreset={setPreview} openEntry={select} />
      {preview && (
        <MarketSkillDetail
          preset={preview}
          busy={loading || actions.busy}
          error={actions.error}
          dismiss={() => setPreview(undefined)}
          download={() => request(preview)}
          imported={select}
        />
      )}
    </>
  )
}

const MarketGrid = ({
  presets,
  entries,
  openPreset,
  openEntry,
}: {
  presets: MarketPreset[]
  entries: SkillCatalogEntry[]
  openPreset: (preset: MarketPreset) => void
  openEntry: (id: string) => void
}) => {
  if (!presets.length && !entries.length)
    return (
      <EmptyState
        icon="search"
        title="没有找到匹配的技能"
        description="换个关键词，或切换到其他来源。"
      />
    )
  return (
    <div className="skill-catalog-grid">
      {presets.map((preset) => (
        <MarketPresetCard
          key={`${preset.source.id}:${preset.directory}`}
          preset={preset}
          select={() => openPreset(preset)}
        />
      ))}
      {entries.map((item) => (
        <SkillCatalogCard key={item.id} entry={item} open={() => openEntry(item.id)} />
      ))}
    </div>
  )
}

const matchingPresets = (entries: SkillCatalogEntry[], filter: SkillCatalogFilter) => {
  const search = filter.query.trim().toLocaleLowerCase()
  return marketPresets.filter(
    (preset) =>
      (!filter.source || filter.source === preset.source.repository) &&
      !entries.some((entry) => presetMatchesEntry(preset, entry)) &&
      [preset.title, preset.source.name, ...preset.summary, preset.directory]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search),
  )
}
