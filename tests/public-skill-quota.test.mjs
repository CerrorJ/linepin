import assert from 'node:assert/strict'
import test from 'node:test'
import { quotaWaitMs } from '../build/public-skill-quota.mjs'

test('匿名配额只在不足三次且有有效重置时间时等待一个窗口', () => {
  const now = 1_000_000
  assert.equal(quotaWaitMs({ remaining: 0, reset: 1010 }, now), 12_000)
  assert.equal(quotaWaitMs({ remaining: 2, reset: 4600 }, now), 3_602_000)
  assert.equal(quotaWaitMs({ remaining: 3, reset: 1010 }, now), 0)
  assert.equal(quotaWaitMs({ remaining: 0, reset: 999 }, now), 0)
  assert.equal(quotaWaitMs({ remaining: 0, reset: 4601 }, now), 0)
  assert.equal(quotaWaitMs({ remaining: 0 }, now), 0)
  assert.equal(quotaWaitMs(undefined, now), 0)
})
