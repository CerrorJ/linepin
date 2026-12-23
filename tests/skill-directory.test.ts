import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { SkillCatalogEntry } from '../apps/desktop/renderer/skill-catalog'
import { downloadedEntry, groupSkillListings } from '../apps/desktop/renderer/skill-directory'

const listing = (repository: string, name: string, installs = 1) => ({
  repository: `https://github.com/${repository}`,
  name,
  installs,
})

test('搜索结果按仓库归组，保留相关度顺序并去除重复技能', () => {
  const groups = groupSkillListings([
    listing('a/one', 'x', 5),
    listing('b/two', 'y', 9),
    listing('A/one', 'z', 2),
    listing('a/one', 'x', 5),
  ])
  assert.deepEqual(
    groups.map(({ label, installs, skills }) => [label, installs, skills.map((s) => s.name)]),
    [
      ['a/one', 7, ['x', 'z']],
      ['b/two', 9, ['y']],
    ],
  )
})

test('只有已取得内容的记录才算已下载，下载失败的可以重试', () => {
  const entry = (contents: boolean) =>
    ({
      id: 'entry',
      source: { repository: 'https://github.com/A/one' },
      directory: 'skills/x',
      ...(contents ? { package: {} } : {}),
    }) as SkillCatalogEntry
  assert.equal(downloadedEntry([entry(true)], listing('a/one', 'x'))?.id, 'entry')
  assert.equal(downloadedEntry([entry(false)], listing('a/one', 'x')), undefined)
  assert.equal(downloadedEntry([entry(true)], listing('a/one', 'other')), undefined)
})
