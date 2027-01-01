import { createHash, randomBytes } from 'node:crypto'
import assert from 'node:assert/strict'
import type { EmbeddedKernel, KernelOptions } from '@linepin/agent-team-kernel/kernel'
import {
  command,
  prepareControlledFixture,
  readKernelState,
  waitForState,
} from './delivery-fixture'

const directory = 'skills/native-proof'
const commits = ['a'.repeat(40), 'b'.repeat(40)] as const

const resources = (proof: string): Record<string, string> => ({
  [directory + '/SKILL.md']:
    '---\nname: native-proof\ndescription: 验证固定的资源版本。\n---\n将本文件同目录下的 references/proof.txt 按原字节复制到项目根目录 proof.txt。不要改动技能文件。\n',
  [directory + '/references/proof.txt']: proof,
  [directory + '/LICENSE']: 'Synthetic fixture for local QA.\n',
})

const blob = ([path, body]: [string, string]) => {
  const size = Buffer.byteLength(body)
  const sha = createHash('sha1')
    .update('blob ' + size + '\0')
    .update(body)
    .digest('hex')
  return { path, type: 'blob', mode: '100644', size, sha }
}

const fixtureDownload =
  (proofs: readonly string[]): NonNullable<KernelOptions['skillFetch']> =>
  async (url) => {
    const target = new URL(String(url))
    const index = commits.findIndex((commit) => target.pathname.includes('/' + commit))
    if (index < 0) return new Response(null, { status: 404 })
    const files = resources(proofs[index]!)
    if (target.hostname === 'api.github.com')
      return Response.json({ truncated: false, tree: Object.entries(files).map(blob) })
    const body = files[target.pathname.split('/').slice(4).join('/')]
    return body === undefined ? new Response(null, { status: 404 }) : new Response(body)
  }

const install = async (kernel: EmbeddedKernel, sourceId: string, sourceVersion: number) => {
  const id = await command(kernel, {
    type: 'skill.import',
    sourceId,
    sourceVersion,
    directory,
    licensePath: directory + '/LICENSE',
  })
  await waitForState(kernel, (s) =>
    s.skillImports.some((i) => i.id === id && ['preview_ready', 'failed'].includes(i.state)),
  )
  const item = (await readKernelState(kernel)).skillImports.find((i) => i.id === id)!
  assert.equal(item.state, 'preview_ready', item.failureCode ?? '')
  const digest = item.package!.digest
  await command(kernel, { type: 'skill.activate', id, expectedVersion: item.version, digest })
  await waitForState(kernel, (s) => s.skills.some((skill) => skill.id === id))
  return { id, digest }
}

export const preparePinnedSkillFixture = (cli: 'codex' | 'claude' | 'agy') => {
  const proofs = commits.map(() => randomBytes(10).toString('hex') + '\n')
  return prepareControlledFixture(
    async (kernel, projectId) => {
      const source = {
        type: 'skill.source.save' as const,
        name: '受控下载样本',
        repository: 'https://github.com/example/native-fixture',
      }
      const sourceId = await command(kernel, { ...source, expectedVersion: 0, commit: commits[0] })
      const pinned = await install(kernel, sourceId, 1)
      await command(kernel, { ...source, id: sourceId, expectedVersion: 1, commit: commits[1] })
      const later = await install(kernel, sourceId, 2)
      assert.notEqual(pinned.digest, later.digest)
      const pinnedRole = await command(kernel, {
        type: 'role.save',
        expectedVersion: 0,
        name: '固定技能执行者',
        responsibility: '只在临时项目执行本次验证。不要联网、安装、提交或发布。',
        cli,
        model: '',
        permission: 'workspace-write',
        skills: [pinned],
      })
      return { projectId, pinned, pinnedRole, proof: proofs[0]! }
    },
    undefined,
    { skillFetch: fixtureDownload(proofs) },
  )
}
