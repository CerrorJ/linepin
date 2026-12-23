import { useRef, useState } from 'react'
import { skillLocationSchema, type SkillListing } from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'
import { resolveSkillSource } from './skill-source-resolver'
import type { WorkspaceActions } from './use-workspace'

/** 把搜索结果固定到提交后走原有导入流程：只生成预览，安装仍由用户核对许可证后确认。 */
export const useDirectoryDownload = (actions: WorkspaceActions) => {
  const active = useRef(false)
  const [pending, setPending] = useState('')
  const [failure, setFailure] = useState<{ name: string; message: string }>()

  const importListing = async (listing: SkillListing) => {
    const { repository, name } = listing
    const location = skillLocationSchema.parse(await workflow().locateSkill({ repository, name }))
    const source = await resolveSkillSource(actions, {
      name: repository.replace('https://github.com/', ''),
      repository,
      commit: location.commit,
    })
    if (!source) return
    return actions.execute({
      type: 'skill.import',
      sourceId: source.id,
      sourceVersion: source.version,
      directory: location.directory,
      licensePath: location.licensePath,
    })
  }

  const download = async (listing: SkillListing): Promise<string | undefined> => {
    if (active.current || actions.busy) return
    active.current = true
    setPending(listing.name)
    setFailure(undefined)
    try {
      const preview = await importListing(listing)
      // 命令失败时具体原因由工作台错误给出。
      if (!preview) setFailure({ name: listing.name, message: '' })
      return preview?.id
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'SKILL_DOWNLOAD_FAILED'
      setFailure({ name: listing.name, message })
    } finally {
      active.current = false
      setPending('')
    }
  }
  return { download, pending, failure }
}
