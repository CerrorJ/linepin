import { useRef, useState } from 'react'
import type { WorkspaceActions } from './use-workspace'
import type { SkillCatalogEntry } from './skill-catalog'
import { useI18n } from './preferences'
import { NavigationIcon } from './navigation-icon'

// 仅内置已核对许可证的条目，下载与激活仍走内核的固定提交和摘要核验。
export const marketPresets = [
  {
    id: 'b08d3541-e8a9-41cd-8598-2993fc5d8e06',
    name: 'OpenAI',
    title: 'OpenAI Docs',
    description: '查询 OpenAI 官方文档与 API 用法。',
    repository: 'https://github.com/openai/skills',
    commit: '49f948faa9258a0c61caceaf225e179651397431',
    directory: 'skills/.curated/openai-docs',
  },
  {
    id: 'f96f9e36-e274-41ac-a44c-d5191edccf94',
    name: 'Anthropic',
    title: 'Skill Creator',
    description: '创建、测试和改进技能。',
    repository: 'https://github.com/anthropics/skills',
    commit: 'c82f95bc9d46711013adb11f692bcd915f559ce0',
    directory: 'skills/skill-creator',
  },
] as const

type Preset = (typeof marketPresets)[number]

const sameSource = (source: SkillCatalogEntry['source'], preset: Preset) =>
  source.repository.toLowerCase() === preset.repository && source.commit === preset.commit

export const useMarketPresets = (actions: WorkspaceActions, select: (id: string) => void) => {
  const active = useRef(false)
  const [loading, setLoading] = useState(false)
  const request = async (preset: Preset) => {
    if (active.current || actions.busy) return
    active.current = true
    setLoading(true)
    try {
      const existing = actions.state?.skillSources.find((source) => sameSource(source, preset))
      const licensePath = `${preset.directory}/LICENSE.txt`
      const result =
        existing ??
        (await actions.execute({
          type: 'skill.source.save',
          id: preset.id,
          expectedVersion: 0,
          name: preset.name,
          repository: preset.repository,
          commit: preset.commit,
        }))
      if (!result) return
      const preview = await actions.execute({
        type: 'skill.import',
        sourceId: result.id,
        sourceVersion: existing?.version ?? 1,
        directory: preset.directory,
        licensePath,
      })
      if (preview) select(preview.id)
    } finally {
      active.current = false
      setLoading(false)
    }
  }
  return { request, loading }
}

export const matchesMarketPreset = (preset: Preset, entries: SkillCatalogEntry[]) =>
  entries.some(
    (item) =>
      sameSource(item.source, preset) &&
      item.directory === preset.directory &&
      (item.imported?.licensePath ?? item.package?.licensePath) ===
        `${preset.directory}/LICENSE.txt`,
  )

export const MarketPresetCard = ({
  preset,
  select,
  disabled,
}: {
  preset: Preset
  select: () => void
  disabled: boolean
}) => {
  const { t } = useI18n()
  return (
    <article className="skill-catalog-card" data-market-preset={preset.id}>
      <div className="skill-card-heading">
        <span className="skill-catalog-icon">
          <NavigationIcon name="skills" />
        </span>
        <div>
          <h2>{preset.title}</h2>
          <small>{preset.name}</small>
        </div>
      </div>
      <p className="skill-card-description">{t(preset.description)}</p>
      <div className="skill-card-bottom">
        <small>Apache-2.0</small>
        <button type="button" disabled={disabled} onClick={select}>
          {t('下载预览')}
        </button>
      </div>
    </article>
  )
}
