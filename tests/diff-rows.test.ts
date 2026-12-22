import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diffRows, diffTotals } from '../apps/desktop/renderer/diff-rows'
import { parseUnifiedDiff } from '../apps/desktop/renderer/diff-summary'

const diff = [
  'diff --git a/a.ts b/a.ts',
  '--- a/a.ts',
  '+++ b/a.ts',
  '@@ -10,4 +10,4 @@ export const demo = () => {',
  ' keep',
  '-old',
  '+new',
  ' ',
  '\\ No newline at end of file',
  '',
].join('\n')

test('改动行带新旧行号：增删各自推进，段标题不占行号，空白上下文行保留', () => {
  const [file] = parseUnifiedDiff(diff)
  assert.ok(file)
  assert.deepEqual(diffRows(file), [
    { kind: 'hunk', text: 'export const demo = () => {' },
    { kind: 'context', text: 'keep', before: 10, after: 10 },
    { kind: 'removed', text: 'old', before: 11 },
    { kind: 'added', text: 'new', after: 11 },
    { kind: 'context', text: '', before: 12, after: 12 },
    { kind: 'note', text: 'No newline at end of file' },
  ])
})

test('改动合计按文件累加，没有文件时为零', () => {
  const files = parseUnifiedDiff(`${diff}${diff.replaceAll('a.ts', 'b.ts')}`)
  assert.deepEqual(diffTotals(files), { files: 2, added: 2, removed: 2 })
  assert.deepEqual(diffTotals([]), { files: 0, added: 0, removed: 0 })
})
