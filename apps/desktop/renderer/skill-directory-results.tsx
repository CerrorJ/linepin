import { useState } from 'react'
import type { SkillSearchResult } from '@linepin/agent-team-kernel/protocol'
import { EmptyState } from './empty-state'
import { NavigationIcon } from './navigation-icon'
import { useI18n } from './preferences'
import type { SkillCatalogEntry } from './skill-catalog'
import { installCount } from './skill-counts'
import { groupSkillListings, type SkillRepository } from './skill-directory'
import { SkillDirectoryDetail } from './skill-directory-detail'
import { useSkillSearch } from './use-skill-search'
import type { WorkspaceActions } from './use-workspace'

interface DirectoryContext {
  entries: SkillCatalogEntry[]
  actions: WorkspaceActions
  select: (id: string) => void
}

/** skills.sh 的实时内容：没有关键词时是热门榜，输入后是搜索结果；应用不自带目录。 */
export const SkillDirectoryResults = ({
  query,
  ...context
}: DirectoryContext & { query: string }) => {
  const { t } = useI18n()
  const search = useSkillSearch(query)
  return (
    <section aria-labelledby="skill-directory">
      <div className="skill-directory-heading">
        <h2 id="skill-directory">{t(search.popular ? '热门技能' : '搜索结果')} · skills.sh</h2>
        <small className="muted">
          {t('内容实时读取，搜索词会发送到 skills.sh。安装前仍需核对技能内容与许可证。')}
        </small>
      </div>
      {search.state === 'searching' && <p role="status">{t('正在读取公开目录…')}</p>}
      {search.state === 'failed' && (
        <p role="alert">
          {t('暂时无法读取公开目录。')}{' '}
          <button type="button" onClick={search.retry}>
            {t('重试')}
          </button>
        </p>
      )}
      {search.result && <DirectoryGrid result={search.result} {...context} />}
    </section>
  )
}

const DirectoryGrid = ({
  result,
  ...context
}: DirectoryContext & { result: SkillSearchResult }) => {
  const { t } = useI18n()
  const [opened, open] = useState<SkillRepository>()
  if (!result.skills.length)
    return <EmptyState icon="search" title="没有找到匹配的技能" description="换个关键词再试。" />
  return (
    <>
      <div className="skill-catalog-grid">
        {groupSkillListings(result.skills).map((group) => (
          <RepositoryCard key={group.repository} group={group} open={() => open(group)} />
        ))}
      </div>
      {result.omitted > 0 && (
        <p className="muted">
          {t('另有 N 项不是公共 GitHub 仓库或名称不合规范，未列出。').replace(
            'N',
            String(result.omitted),
          )}
        </p>
      )}
      {opened && (
        <SkillDirectoryDetail group={opened} dismiss={() => open(undefined)} {...context} />
      )}
    </>
  )
}

const RepositoryCard = ({ group, open }: { group: SkillRepository; open: () => void }) => {
  const { t, language } = useI18n()
  return (
    <article className="skill-catalog-card" data-skill-repository={group.label}>
      <div className="skill-card-heading">
        <span className="skill-catalog-icon">
          <NavigationIcon name="skills" />
        </span>
        <div>
          <h2>{group.label}</h2>
          <small>{t('N 项技能').replace('N', String(group.skills.length))}</small>
        </div>
      </div>
      <p className="skill-card-description">{group.skills.map((skill) => skill.name).join(', ')}</p>
      <div className="skill-card-bottom">
        <small>{installCount(group.installs, language, t)}</small>
        <button type="button" onClick={open}>
          {t('选择技能')}
        </button>
      </div>
    </article>
  )
}
