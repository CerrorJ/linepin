import { useEffect, useState } from 'react'
import { skillSearchInputSchema } from '@linepin/agent-team-kernel/protocol'
import { isFresh, lastAnswer, readDirectory, type DirectoryAnswer } from './skill-directory-cache'

const typingPause = 400

export interface SkillSearch {
  state: 'searching' | 'ready' | 'failed'
  /** 没有关键词或关键词过短时，内容是热门榜而不是搜索结果。 */
  popular: boolean
  /** 更新期间和更新失败时，仍是上次读到的内容。 */
  answer: DirectoryAnswer | undefined
  retry: () => void
}

/** 停止输入后才查询公开目录；已有内容先显示，再在后台更新。 */
export const useSkillSearch = (text: string): SkillSearch => {
  const input = skillSearchInputSchema.safeParse({ query: text })
  const query = (input.success && input.data.query) || ''
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState({ key: '', failed: false })
  const key = `${attempt}:${query}`
  useEffect(() => {
    let current = true
    const settle = (failed: boolean) => {
      if (current) setSettled({ key, failed })
    }
    const timer = setTimeout(
      () => {
        readDirectory(query).then(
          () => settle(false),
          () => settle(true),
        )
      },
      query && !lastAnswer(query) ? typingPause : 0,
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [key, query])
  const answer = lastAnswer(query)
  const done = settled.key === key
  return {
    state: done && settled.failed ? 'failed' : done || isFresh(answer) ? 'ready' : 'searching',
    popular: !query,
    answer,
    retry: () => setAttempt((count) => count + 1),
  }
}
