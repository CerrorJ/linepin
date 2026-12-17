import { useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import { useI18n } from './preferences'
import { PageHeading } from './page-heading'
import { CreateDialog } from './create-dialog'
import { CreationMark } from './creation-mark'
import { SkillSources } from './skill-sources'
import { skillCatalog, filterSkillCatalog, type SkillCatalogEntry } from './skill-catalog'
import { SkillCatalogControls, type SkillCatalogFilter } from './skill-catalog-controls'
import { SkillCatalogCard } from './skill-catalog-card'
import { SkillCatalogDetail } from './skill-catalog-detail'
import { restoreSkillCatalogFocus } from './skill-catalog-focus'
import { LocalSkillInventory } from './local-skill-inventory'
import {
  marketPresets,
  matchesMarketPreset,
  MarketPresetCard,
  useMarketPresets,
} from './skill-market-presets'
import './skills.css'
import './skill-catalog.css'

export const SkillPage = ({ actions }: { actions: WorkspaceActions }) => {
  const { t } = useI18n()
  const [filter, change] = useState<SkillCatalogFilter>({ installed: false, query: '', source: '' })
  const [selected, select] = useState('')
  const state = actions.state
  const entries = state ? skillCatalog(state) : []
  const entry = entries.find((item) => item.id === selected)
  return (
    <section className="skill-catalog-page">
      <PageHeading title="技能">
        {!filter.installed && <SkillSourceDialog actions={actions} imported={select} />}
      </PageHeading>
      {actions.error && <p role="alert">{t(actions.error)}</p>}
      {!state ? (
        <p role="status">{t('正在读取内核状态…')}</p>
      ) : (
        <>
          <SkillCatalogControls filter={filter} change={change} sources={state.skillSources} />
          {filter.installed ? (
            <LocalSkillResults
              entries={filterSkillCatalog(entries, filter)}
              query={filter.query}
              select={select}
            />
          ) : (
            <MarketSkillResults
              entries={entries}
              filter={filter}
              select={select}
              actions={actions}
            />
          )}
        </>
      )}
      <SelectedSkillDetail entry={entry} actions={actions} select={select} />
    </section>
  )
}

const SelectedSkillDetail = ({
  entry,
  actions,
  select,
}: {
  entry: SkillCatalogEntry | undefined
  actions: WorkspaceActions
  select: (id: string) => void
}) =>
  entry && (
    <SkillCatalogDetail
      entry={entry}
      actions={actions}
      openImport={select}
      close={() => {
        select('')
        restoreSkillCatalogFocus()
      }}
    />
  )

const LocalSkillResults = ({
  entries,
  query,
  select,
}: {
  entries: SkillCatalogEntry[]
  query: string
  select: (id: string) => void
}) => {
  const { t } = useI18n()
  return (
    <>
      {entries.length > 0 && (
        <section>
          <h2>{t('拾线已安装')}</h2>
          <div className="skill-catalog-grid">
            {entries.map((item) => (
              <SkillCatalogCard key={item.id} entry={item} open={() => select(item.id)} />
            ))}
          </div>
        </section>
      )}
      <LocalSkillInventory query={query} />
    </>
  )
}

const MarketSkillResults = ({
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
  const { t } = useI18n()
  const { request, loading } = useMarketPresets(actions, select)
  const search = filter.query.trim().toLocaleLowerCase()
  const presets = marketPresets.filter(
    (preset) =>
      (!filter.source || filter.source === preset.repository) &&
      !matchesMarketPreset(preset, entries) &&
      [preset.title, preset.name, t(preset.description), preset.directory]
        .join(' ')
        .toLocaleLowerCase()
        .includes(search),
  )
  const visible = filterSkillCatalog(entries, filter)
  if (!presets.length && !visible.length)
    return (
      <section className="empty-state">
        <h2>{t('没有找到匹配的技能')}</h2>
      </section>
    )
  return (
    <div className="skill-catalog-grid">
      {presets.map((preset) => (
        <MarketPresetCard
          key={preset.id}
          preset={preset}
          disabled={loading || actions.busy}
          select={() => void request(preset)}
        />
      ))}
      {visible.map((item) => (
        <SkillCatalogCard key={item.id} entry={item} open={() => select(item.id)} />
      ))}
    </div>
  )
}

const SkillSourceDialog = ({
  actions,
  imported,
}: {
  actions: WorkspaceActions
  imported: (id: string) => void
}) => (
  <CreateDialog
    title="管理技能源"
    trigger="添加来源 / 预览技能"
    error={actions.error}
    triggerIcon={<CreationMark />}
  >
    {(close) => (
      <SkillSources
        sources={actions.state?.skillSources ?? []}
        actions={actions}
        imported={(id) => {
          close()
          imported(id)
        }}
      />
    )}
  </CreateDialog>
)
