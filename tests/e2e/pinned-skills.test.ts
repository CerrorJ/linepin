import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { prepareAgentToolsFixture } from './agent-tools-fixture'
import { openConversation, openTaskSite } from './navigation-helpers'
import { launch, quit, snapshot } from './workflow-helpers'

test('角色固定版本与当前同名本机技能分列，摘要对应原执行', { timeout: 45000 }, async () => {
  const fixture = await prepareAgentToolsFixture()
  const home = join(fixture.data, 'example-codex-home')
  const local = join(home, 'skills', 'to-spec')
  await mkdir(local, { recursive: true })
  await writeFile(
    join(local, 'SKILL.md'),
    '---\nname: to-spec\ndescription: Local copy.\nversion: "1.0.3"\n---\nprivate text',
  )
  const app = await launch(fixture.data, { CODEX_HOME: home })
  try {
    const page = await app.firstWindow()
    await openConversation(page, fixture.specTaskId)
    const state = await snapshot(page)
    const run = state.runs.find((r) => r.taskId === fixture.specTaskId)!
    const site = await openTaskSite(page)
    await site.locator('[data-run-id="' + run.id + '"] > button').click({ timeout: 7000 })
    const section = page.getByRole('region', { name: '角色固定技能' })
    await section.locator('summary').click({ timeout: 6000 })
    await section.getByText(/本机同名技能.*Codex.*1.0.3/).waitFor({ timeout: 6000 })
    const info = await section.innerText()
    assert.match(info, /受控技能来源/)
    assert.ok(info.includes(run.roleSnapshot.skills[0]!.digest))
    assert.ok(info.includes('a'.repeat(40)))
    assert.doesNotMatch(info, /private text/)
    await quit(app)
  } finally {
    await app.close().catch(() => undefined)
    await fixture.cleanup()
  }
})
