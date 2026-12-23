import { createHash, randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { EmbeddedKernel, KernelOptions } from '@linepin/agent-team-kernel/kernel'
import {
  command,
  prepareControlledFixture,
  readKernelState,
  waitForState,
} from './delivery-fixture'

const files: Record<string, string> = {
  'skills/to-spec/SKILL.md':
    '---\nname: to-spec\ndescription: 编写产品方案\ndisable-model-invocation: true\n---\n写出方案文件。\n',
  LICENSE: 'MIT License\nCopyright (c) Linepin synthetic test fixture\n',
}

const blob = ([path, body]: [string, string]) => {
  const bytes = Buffer.from(body)
  const sha = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
  return { path, type: 'blob', mode: '100644', size: bytes.length, sha }
}

/** 合成的下载端口，只供夹具安装 to-spec；真实技能来源由技能流程测试覆盖。 */
const skillFetch: NonNullable<KernelOptions['skillFetch']> = async (url) => {
  const target = new URL(String(url))
  if (target.hostname === 'api.github.com')
    return Response.json({ truncated: false, tree: Object.entries(files).map(blob) })
  const body = files[target.pathname.split('/').slice(4).join('/')]
  return body === undefined ? new Response('', { status: 404 }) : new Response(body)
}

const installSpecSkill = async (kernel: EmbeddedKernel) => {
  const sourceId = await command(kernel, {
    type: 'skill.source.save',
    expectedVersion: 0,
    name: '受控技能来源',
    repository: 'https://github.com/example/skills',
    commit: 'a'.repeat(40),
  })
  const id = await command(kernel, {
    type: 'skill.import',
    sourceId,
    sourceVersion: 1,
    directory: 'skills/to-spec',
    licensePath: 'LICENSE',
  })
  await waitForState(kernel, (state) => state.skillImports[0]?.state === 'preview_ready')
  const [preview] = (await readKernelState(kernel)).skillImports
  await command(kernel, {
    type: 'skill.activate',
    id,
    expectedVersion: preview!.version,
    digest: preview!.package!.digest,
  })
  await waitForState(kernel, (state) => state.skills.length === 1)
  const [skill] = (await readKernelState(kernel)).skills
  return { id: skill!.id, digest: skill!.digest }
}

const toolCall = (toolName: string, input: unknown) => ({
  answer: '',
  sessionId: 'controlled-session',
  toolCalls: [{ toolUseId: randomUUID(), toolName, input }],
})

/** 提示词里带方案规则的是产品经理；另一段对话先建定时任务，再答复。 */
const controlledTools = (): NonNullable<KernelOptions['execute']> => {
  let scheduled = false
  return async ({ prompt, cwd }) => {
    if (prompt.includes('产品方案交付规则')) {
      await mkdir(join(cwd, 'docs/tickets'), { recursive: true })
      await writeFile(join(cwd, 'docs/spec.md'), '# 登录改版\n\n支持短信登录。\n')
      await writeFile(join(cwd, 'docs/tickets/1-login.md'), '实现短信登录页面。\n')
      return toolCall('request_spec_approval', {
        title: '登录改版',
        summary: '受控方案摘要，不是真实模型输出。',
        specPath: 'docs/spec.md',
        ticketsPath: 'docs/tickets',
      })
    }
    if (scheduled) return { answer: 'CONTROLLED_SCHEDULE_ANSWER', sessionId: 'controlled-session' }
    scheduled = true
    return toolCall('schedule_manage', {
      action: 'add',
      title: '每日巡检',
      prompt: '检查依赖更新',
      rule: { kind: 'cron', expression: '0 9 * * 1-5', timezone: 'Asia/Shanghai' },
    })
  }
}

/** 一段在对话里创建了定时任务并整理过上下文的对话，和一段等待确认方案的对话。 */
export const prepareAgentToolsFixture = () =>
  prepareControlledFixture(
    async (kernel, projectId, roleId) => {
      const start = async (role: string, title: string) => {
        const taskId = await command(kernel, {
          type: 'task.create',
          projectId,
          roleId: role,
          title,
          goal: title,
          acceptanceCriteria: title,
        })
        await command(kernel, { type: 'run.start', taskId, expectedVersion: 1 })
        return taskId
      }
      const scheduleTaskId = await start(roleId, '安排依赖巡检')
      await waitForState(kernel, (state) => state.deliveries.length === 1)
      await command(kernel, {
        type: 'task.compact',
        taskId: scheduleTaskId,
        expectedVersion: (await readKernelState(kernel)).tasks[0]!.version,
      })
      await waitForState(kernel, (state) => state.tasks[0]?.compaction?.status === 'succeeded')
      const productRoleId = await command(kernel, {
        type: 'role.save',
        expectedVersion: 0,
        name: '产品经理',
        responsibility: '编写产品方案',
        cli: 'claude',
        model: '',
        permission: 'workspace-write',
        skills: [await installSpecSkill(kernel)],
      })
      const specTaskId = await start(productRoleId, '规划登录改版')
      await waitForState(kernel, (state) => state.humanRequests.length === 1)
      return { scheduleTaskId, specTaskId }
    },
    controlledTools(),
    {
      skillFetch,
      sessions: {
        compact: async ({ sessionId }) => ({ sessionId, compacted: true }),
        list: async () => [],
      },
    },
  )

/** 按 Claude Code 的保存格式写一份合成会话；配置目录由测试指定，不读取用户自己的会话。 */
export const writeClaudeSession = async (input: {
  configDirectory: string
  repository: string
  title: string
}) => {
  const id = randomUUID()
  const directory = join(
    input.configDirectory,
    'projects',
    input.repository.replace(/[^a-zA-Z0-9]/g, '-'),
  )
  await mkdir(directory, { recursive: true })
  const row = {
    type: 'user',
    sessionId: id,
    cwd: input.repository,
    message: { content: input.title },
  }
  await writeFile(join(directory, `${id}.jsonl`), `${JSON.stringify(row)}\n`)
  return id
}
