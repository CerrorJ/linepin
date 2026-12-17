import { communitySkillSummaries } from './skill-market-community-summaries'
import { openaiArchiveSummaries, openaiPluginSummaries } from './skill-market-openai-summaries'

export type SkillSummary = [chinese: string, english: string]

// 用途摘要随目录提供。完整原文随固定版本载入，避免在目录内复制上游说明。
const byDirectory: Record<string, Record<string, SkillSummary>> = {
  plugins: openaiPluginSummaries,
  'skills/.curated': openaiArchiveSummaries,
  skills: communitySkillSummaries,
}

export const skillSummaryFor = (directory: string, path: string): SkillSummary => {
  const summary = byDirectory[directory]?.[path]
  if (!summary) throw new Error(`Missing skill summary for ${directory}/${path}`)
  return summary
}
