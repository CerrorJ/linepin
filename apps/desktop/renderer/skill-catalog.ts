import type {
  SkillImport,
  SkillPackage,
  WorkspaceSnapshot,
} from '@linepin/agent-team-kernel/protocol'
import { marketPresetForEntry } from './skill-market-sources'

export interface SkillCatalogEntry {
  id: string
  source: SkillImport['source']
  directory: string
  imported?: SkillImport
  installed?: SkillPackage
  package?: SkillPackage
}

/**
 * 目录投影内核的全部导入记录与已安装版本：导入中或失败的记录可能还没有技能包内容。
 * 不制造远程市场条目或兼容性证明。
 */
export const skillCatalog = (
  state: Pick<WorkspaceSnapshot, 'skills' | 'skillImports'>,
): SkillCatalogEntry[] => {
  const installed = new Map(state.skills.map((skill) => [skill.id, skill]))
  const entries = state.skillImports.map((item): SkillCatalogEntry => {
    const skill = installed.get(item.id)
    const contents = skill ?? item.package
    installed.delete(item.id)
    return {
      id: item.id,
      source: item.source,
      directory: item.directory,
      imported: item,
      ...(skill ? { installed: skill } : {}),
      ...(contents ? { package: contents } : {}),
    }
  })
  for (const skill of installed.values())
    entries.push({
      id: skill.id,
      source: skill.source,
      directory: skill.directory,
      installed: skill,
      package: skill,
    })
  return entries.reverse()
}

export const filterSkillCatalog = (
  entries: SkillCatalogEntry[],
  filter: { installed: boolean; source: string; query: string },
): SkillCatalogEntry[] => {
  const query = filter.query.trim().toLocaleLowerCase()
  return entries.filter((entry) => {
    if (filter.installed && !entry.installed?.available) return false
    if (
      filter.source &&
      ![entry.source.id, entry.source.repository.toLowerCase()].includes(filter.source)
    )
      return false
    return [
      entry.package?.name,
      entry.package?.description,
      entry.source.name,
      entry.source.repository,
      entry.source.commit,
      entry.directory,
      ...(marketPresetForEntry(entry)?.summary ?? []),
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(query)
  })
}
