import { useEffect, useState } from 'react'
import {
  skillSearchInputSchema,
  skillSearchResultSchema,
  type SkillSearchResult,
} from '@linepin/agent-team-kernel/protocol'
import { workflow } from './desktop-api'

const typingPause = 400

export interface SkillSearch {
  state: 'searching' | 'ready' | 'failed'
  /** 没有关键词或关键词过短时，内容是当前热门榜而不是搜索结果。 */
  popular: boolean
  result?: SkillSearchResult
  retry: () => void
}

/** 停止输入后才查询公开目录；较早的回复不能覆盖当前关键词的结果。 */
export const useSkillSearch = (text: string): SkillSearch => {
  const input = skillSearchInputSchema.safeParse({ query: text })
  const query = input.success ? input.data.query : undefined
  const [attempt, setAttempt] = useState(0)
  const [answer, setAnswer] = useState<{ key: string; result?: SkillSearchResult }>()
  const key = `${attempt}:${query ?? ''}`
  useEffect(() => {
    let current = true
    const timer = setTimeout(
      () => {
        void workflow()
          .searchSkills(query ? { query } : {})
          .then((raw) => ({ key, result: skillSearchResultSchema.parse(raw) }))
          .catch(() => ({ key }))
          .then((next) => {
            if (current) setAnswer(next)
          })
      },
      query ? typingPause : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [key, query])
  const base = { popular: !query, retry: () => setAttempt((count) => count + 1) }
  if (answer?.key !== key) return { ...base, state: 'searching' }
  return answer.result
    ? { ...base, state: 'ready', result: answer.result }
    : { ...base, state: 'failed' }
}
