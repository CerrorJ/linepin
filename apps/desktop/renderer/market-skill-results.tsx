import type { WorkspaceActions } from './use-workspace'
import { EmptyState } from './empty-state'
import { filterSkillCatalog, type SkillCatalogEntry } from './skill-catalog'
import type { SkillCatalogFilter } from './skill-catalog-controls'
import { SkillCatalogCard } from './skill-catalog-card'
import { SkillDirectoryResults } from './skill-directory-results'
import { useI18n } from './preferences'

/** 先列出已下载的技能，再列出公开目录的实时内容；选定已添加的来源时只看该来源。 */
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
  const { t } = useI18n()
  const visible = filterSkillCatalog(entries, filter)
  return (
    <>
      {visible.length > 0 && (
        <section aria-labelledby="downloaded-skills">
          <h2 id="downloaded-skills">{t('已下载')}</h2>
          <div className="skill-catalog-grid">
            {visible.map((item) => (
              <SkillCatalogCard key={item.id} entry={item} open={() => select(item.id)} />
            ))}
          </div>
        </section>
      )}
      {filter.source ? (
        !visible.length && (
          <EmptyState
            icon="search"
            title="没有找到匹配的技能"
            description="换个关键词，或切换到其他来源。"
          />
        )
      ) : (
        <SkillDirectoryResults
          query={filter.query}
          entries={entries}
          actions={actions}
          select={select}
        />
      )}
    </>
  )
}
