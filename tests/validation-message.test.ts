import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validationMessage } from '../apps/desktop/renderer/validation-message'
import { english } from '../apps/desktop/renderer/english'

const missing = { valueMissing: true, patternMismatch: false }
const pattern = { valueMissing: false, patternMismatch: true }
const other = { valueMissing: false, patternMismatch: false }

test('校验提示按控件类型说明下一步，格式要求取自字段本身', () => {
  assert.equal(validationMessage({ type: 'text', validity: missing }), '请填写此字段')
  assert.equal(validationMessage({ type: 'textarea', validity: missing }), '请填写此字段')
  assert.equal(validationMessage({ type: 'select-one', validity: missing }), '请选择一项')
  assert.equal(validationMessage({ type: 'checkbox', validity: missing }), '请先勾选此项')
  assert.equal(
    validationMessage({ type: 'text', validity: pattern, patternHint: '字段自己的要求' }),
    '字段自己的要求',
  )
  assert.equal(validationMessage({ type: 'text', validity: pattern }), '请检查此字段的格式')
  assert.equal(validationMessage({ type: 'text', validity: other }), '请检查此字段')
})

test('所有校验提示都有英文文案', () => {
  const messages = [
    ...['text', 'select-one', 'checkbox'].map((type) =>
      validationMessage({ type, validity: missing }),
    ),
    validationMessage({ type: 'text', validity: pattern }),
    validationMessage({ type: 'text', validity: other }),
    '请使用小写字母、数字与连字符',
    '请填写 cli_ 开头加 16 位字符的 App ID',
  ]
  for (const message of messages) assert.ok(english[message], message)
})
