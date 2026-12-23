import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isFresh, lastAnswer, readDirectory } from '../apps/desktop/renderer/skill-directory-cache'

const listed = (name: string) => ({
  skills: [{ repository: 'https://github.com/example/skills', name, installs: 1 }],
  omitted: 0,
})

test('热门榜：先给出上次内容，过期后合并为一次请求更新，失败时保留旧内容', async () => {
  const stored = new Map([
    ['weftpilot.popular-skills', JSON.stringify({ result: listed('old'), readAt: 1 })],
  ])
  let reply: () => Promise<unknown> = () => Promise.reject(new Error('OFFLINE'))
  let requests = 0
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    },
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      weftpilot: {
        workflow: {
          searchSkills: () => {
            requests++
            return reply()
          },
        },
      },
    },
  })
  try {
    const name = () => lastAnswer('')?.result.skills[0]?.name
    assert.equal(name(), 'old')
    assert.equal(isFresh(lastAnswer('')), false)
    await assert.rejects(readDirectory(''), /OFFLINE/)
    assert.equal(name(), 'old')
    reply = () => Promise.resolve(listed('new'))
    await Promise.all([readDirectory(''), readDirectory('')])
    assert.equal(requests, 2)
    assert.equal(name(), 'new')
    assert.match(stored.get('weftpilot.popular-skills')!, /"new"/)
    await readDirectory('')
    assert.equal(requests, 2)
    assert.equal(lastAnswer('pdf'), undefined)
    await readDirectory('pdf')
    assert.equal(stored.size, 1)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
    Reflect.deleteProperty(globalThis, 'window')
  }
})
