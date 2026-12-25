import {
  skillSearchResultSchema,
  type SkillSearchResult,
} from '@linepin/agent-team-kernel/protocol'
import { z } from 'zod'
import { workflow } from './desktop-api'

const storageKey = 'weftpilot.popular-skills'
const freshFor = 10 * 60_000
const maxAnswers = 30

const answerSchema = z.object({ result: skillSearchResultSchema, readAt: z.number() })

export interface DirectoryAnswer {
  result: SkillSearchResult
  readAt: number
}

/** 空关键词对应热门榜。 */
const answers = new Map<string, DirectoryAnswer>()
const pending = new Map<string, Promise<DirectoryAnswer>>()

const readStored = (): DirectoryAnswer | undefined => {
  try {
    const stored = answerSchema.safeParse(JSON.parse(localStorage.getItem(storageKey) ?? 'null'))
    return stored.success ? stored.data : undefined
  } catch {
    return undefined
  }
}

const remember = (query: string, answer: DirectoryAnswer) => {
  answers.delete(query)
  answers.set(query, answer)
  if (answers.size > maxAnswers) answers.delete(answers.keys().next().value!)
  if (query) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(answer))
  } catch {
    /* 存不下时只影响下次启动的首屏速度。 */
  }
}

/** 上次实际读到的内容；热门榜跨启动保留，搜索结果只在本窗口内保留。 */
export const lastAnswer = (query: string): DirectoryAnswer | undefined => {
  const known = answers.get(query)
  if (known || query) return known
  const stored = readStored()
  if (stored) answers.set('', stored)
  return stored
}

export const isFresh = (answer: DirectoryAnswer | undefined): boolean =>
  !!answer && Math.abs(Date.now() - answer.readAt) < freshFor

/** 同一关键词同时只发一次请求；十分钟内读过的直接复用。 */
export const readDirectory = (query: string): Promise<DirectoryAnswer> => {
  const known = lastAnswer(query)
  if (known && isFresh(known)) return Promise.resolve(known)
  const running = pending.get(query)
  if (running) return running
  const reading = workflow()
    .searchSkills(query ? { query } : {})
    .then((raw) => {
      const answer = { result: skillSearchResultSchema.parse(raw), readAt: Date.now() }
      remember(query, answer)
      return answer
    })
    .finally(() => pending.delete(query))
  pending.set(query, reading)
  return reading
}

/** 热门榜接口常需数秒；进入技能页就开始读，失败留到打开“添加技能”时说明。 */
export const preloadPopularSkills = (): void => {
  readDirectory('').catch(() => undefined)
}
