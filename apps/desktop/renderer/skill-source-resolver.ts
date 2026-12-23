import type { SkillSource } from '@linepin/agent-team-kernel/protocol'
import type { WorkspaceActions } from './use-workspace'
import { latestVersions } from './object-versions'

type WantedSource = Pick<SkillSource, 'name' | 'repository' | 'commit'>

const sameRepository = (first: string, second: string) =>
  first.toLowerCase() === second.toLowerCase()

/**
 * 一个仓库快照供多项技能复用。提交变化时在同仓库来源后追加版本并保留用户起的名称，
 * 旧预览仍使用当时的提交。
 */
export const resolveSkillSource = async (
  actions: WorkspaceActions,
  wanted: WantedSource,
): Promise<{ id: string; version: number } | undefined> => {
  const sources = (actions.state?.skillSources ?? []).filter((source) =>
    sameRepository(source.repository, wanted.repository),
  )
  const existing = sources.find((source) => source.commit === wanted.commit)
  if (existing) return existing
  const current = latestVersions(sources)[0]
  const version = current?.version ?? 0
  const result = await actions.execute({
    type: 'skill.source.save',
    ...(current && { id: current.id }),
    name: current?.name ?? wanted.name,
    expectedVersion: version,
    repository: wanted.repository,
    commit: wanted.commit,
  })
  return result && { id: result.id, version: version + 1 }
}
