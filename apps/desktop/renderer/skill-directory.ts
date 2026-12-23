import type { SkillListing } from '@linepin/agent-team-kernel/protocol'
import type { SkillCatalogEntry } from './skill-catalog'

export interface SkillRepository {
  repository: string
  /** owner/name，界面不重复显示固定的 GitHub 前缀。 */
  label: string
  installs: number
  skills: SkillListing[]
}

/** 按仓库归组并保留目录给出的相关度顺序；安装数只统计本次匹配到的技能。 */
export const groupSkillListings = (listings: SkillListing[]): SkillRepository[] => {
  const groups = new Map<string, SkillRepository>()
  for (const listing of listings) {
    const key = listing.repository.toLowerCase()
    const group = groups.get(key) ?? {
      repository: listing.repository,
      label: listing.repository.replace('https://github.com/', ''),
      installs: 0,
      skills: [],
    }
    if (group.skills.some((skill) => skill.name === listing.name)) continue
    group.skills.push(listing)
    group.installs += listing.installs
    groups.set(key, group)
  }
  return [...groups.values()]
}

/** 已有可查看内容的下载或安装；只登记过、下载失败的记录仍可重新下载。 */
export const downloadedEntry = (
  entries: SkillCatalogEntry[],
  listing: SkillListing,
): SkillCatalogEntry | undefined =>
  entries.find(
    (entry) =>
      entry.package &&
      entry.source.repository.toLowerCase() === listing.repository.toLowerCase() &&
      entry.directory.split('/').at(-1) === listing.name,
  )
