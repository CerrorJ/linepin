import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { openProjectComposer, launchWithCli, waitForSnapshot, quit } from './workflow-helpers'
import { confirmPreflight } from './preflight-helpers'
import { preparePinnedSkillFixture } from './pinned-skill-fixture'

for (const cli of ['codex', 'claude', 'agy'] as const)
  test(
    '真实 ' + cli + ' 读取指定旧版 Skill 并生成独立 Git 交付',
    {
      timeout: 120000,
      skip: process.env.WEFTPILOT_REAL_SKILL_CLI !== '1',
    },
    async () => {
      const fixture = await preparePinnedSkillFixture(cli)
      const app = await launchWithCli(fixture.data)
      try {
        const page = await app.firstWindow()
        const form = await openProjectComposer(page, fixture.projectId)
        await form
          .getByRole('combobox', { name: '角色或团队', exact: true })
          .selectOption(fixture.pinnedRole)
        await form.locator('select[name=cli]').selectOption(cli)
        await form
          .getByLabel('任务目标', { exact: true })
          .fill(
            '使用角色绑定的 native-proof 固定技能。读取清单、技能说明和相邻资源，按原字节复制到 proof.txt。只修改这个文件，不联网、不安装、不提交。',
          )
        await form.getByRole('button', { name: '发送', exact: true }).click()
        await confirmPreflight(page)
        const state = await waitForSnapshot({
          page,
          timeout: 90000,
          predicate: (s) => s.runs[0]?.processState === 'confirmed_ended',
        })
        const run = state.runs[0]!
        assert.equal(run.status, 'succeeded', run.failureCode ?? '')
        assert.equal(run.roleSnapshot.id, fixture.pinnedRole)
        assert.equal(run.roleSnapshot.cli, cli)
        assert.deepEqual(run.roleSnapshot.skills, [fixture.pinned])
        const delivery = state.deliveries.find((item) => item.runId === run.id)
        const output = await readFile(join(run.workDirectory, 'proof.txt'), 'utf8').catch(
          (cause) => {
            throw new Error('验证文件缺失。CLI 回答为 ' + (delivery?.answer ?? '').slice(0, 600), {
              cause,
            })
          },
        )
        assert.equal(output, fixture.proof)
        assert.equal(state.tasks[0]?.status, 'in_review')
        assert.deepEqual(delivery?.diff.match(/^diff --git .*$/gm), [
          'diff --git a/proof.txt b/proof.txt',
        ])
        await quit(app)
      } finally {
        await app.close().catch(() => undefined)
        await fixture.cleanup()
      }
    },
  )
