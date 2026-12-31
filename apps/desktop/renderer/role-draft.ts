import { z } from 'zod'
import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import { roleDraftStorage } from './role-draft-storage'
import { skillReferenceSchema } from '@linepin/agent-team-kernel/protocol'
import {
  roleFeishuDraftFields,
  initialRoleFeishuDraft,
  readRoleFeishuEnabled,
} from './role-feishu-draft'

export const roleDraftSchema = z
  .object({
    ...roleFeishuDraftFields,
    name: z.string().max(200),
    responsibility: z.string().max(20_000),
    /** 空字符串表示角色不预设引擎，开始对话时再选。 */
    cli: z.enum(['', 'codex', 'claude', 'agy']),
    profile: z.string().max(100),
    model: z.string().max(200),
    permission: z.enum(['read-only', 'workspace-write']),
    skills: z.array(skillReferenceSchema).max(12),
    slug: z.string().max(64).default(''),
    /** 已取消，Agent-Team 的角色只有职责说明；只为读取升级前的草稿而接受，读取后并入职责。 */
    inputRequirements: z.string().max(20_000).default(''),
    deliveryRequirements: z.string().max(20_000).default(''),
    group: z.string().max(40).default(''),
    step: z.number().int().min(0).max(5).default(0),
    baseVersion: z.number().int().nonnegative().default(0),
    /** 已取消；只为继续读取升级前的草稿而接受，不再使用。 */
    maxConcurrency: z.unknown().optional(),
  })
  .strict()
export type RoleDraft = z.infer<typeof roleDraftSchema>

/** 沿用内核写进提示词的格式，合并后执行者看到的要求不变。 */
const mergedResponsibility = (
  role: Pick<RoleVersion, 'responsibility' | 'inputRequirements' | 'deliveryRequirements'>,
): string =>
  [
    role.responsibility,
    role.inputRequirements && `输入要求：${role.inputRequirements}`,
    role.deliveryRequirements && `交付要求：${role.deliveryRequirements}`,
  ]
    .filter(Boolean)
    .join('\n')

export const initialRoleDraft = (role: RoleVersion | undefined): RoleDraft => {
  if (!role)
    return {
      ...initialRoleFeishuDraft(role),
      name: '',
      responsibility: '',
      cli: '',
      profile: '',
      model: '',
      permission: 'read-only',
      skills: [],
      slug: `role-${crypto.randomUUID().slice(0, 8)}`,
      inputRequirements: '',
      deliveryRequirements: '',
      group: '',
      step: 0,
      baseVersion: 0,
    }
  const profile = role.modelProfileSnapshot
  return {
    ...initialRoleFeishuDraft(role),
    name: role.name,
    responsibility: mergedResponsibility(role),
    cli: role.cli ?? '',
    profile: profile ? `${profile.id}@${profile.version}` : '',
    model: role.model,
    permission: role.permission,
    skills: role.skills,
    slug: role.slug ?? `role-${role.id.replaceAll('-', '')}`,
    inputRequirements: '',
    deliveryRequirements: '',
    group: role.group ?? '',
    step: 0,
    baseVersion: role.version,
  }
}
export const roleDraftKey = (role: RoleVersion | undefined, newDraftId = 'new'): string =>
  `weftpilot.role-draft.${role?.id ?? newDraftId}`

/** 这里只保存表单草稿，无凭据或权威业务状态；跨技能中心导航保留正在编写的职责和配置。 */
export const readRoleDraft = (key: string, fallback?: RoleDraft): RoleDraft | undefined => {
  try {
    const raw: unknown = JSON.parse(
      roleDraftStorage.read(key) ??
        roleDraftStorage.read(`${key}.${fallback?.baseVersion ?? 0}`) ??
        'null',
    )
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
    const result = roleDraftSchema.safeParse({ ...fallback, ...raw })
    if (!result.success) return undefined
    return {
      ...result.data,
      responsibility: mergedResponsibility(result.data),
      inputRequirements: '',
      deliveryRequirements: '',
    }
  } catch {
    return undefined
  }
}

export const writeRoleDraft = (
  key: string,
  element: HTMLFormElement,
  step?: number,
): RoleDraft | undefined => {
  const form = new FormData(element)
  const fields = Object.fromEntries(
    [
      'name',
      'responsibility',
      'cli',
      'profile',
      'model',
      'permission',
      'slug',
      'group',
      'feishuAppId',
      'feishuTenantKey',
      'feishuOwnerOpenId',
      'feishuChatId',
    ].map((name) => [name, String(form.get(name) ?? '')]),
  )
  // CLI切换时旧select可能尚未完成React重绘；草稿必须同步清空旧引擎的模型引用。
  const previous = readRoleDraft(key)
  if (previous && previous.cli !== fields.cli) fields.profile = ''
  const draft = roleDraftSchema.safeParse({
    ...fields,
    feishuMode: form.get('feishuMode') ?? previous?.feishuMode ?? 'inherit',
    feishuManual: form.has('roleFeishuManual'),
    feishuEnabled: readRoleFeishuEnabled(element, previous?.feishuEnabled),
    skills: selectedSkills(form),
    step: step ?? Number(form.get('step')),
    baseVersion: Number(form.get('baseVersion')),
  })
  if (!draft.success) return
  try {
    roleDraftStorage.write(key, JSON.stringify(draft.data))
  } catch {
    /* 存储不可用不阻断表单操作。 */
  }
  return draft.data
}

export const clearRoleDraft = (key: string): void => {
  try {
    roleDraftStorage.remove(key)
  } catch {
    /* 保存已经成功，不将草稿清理失败变成业务失败。 */
  }
}

export const readSelectedRole = (): string => {
  try {
    return roleDraftStorage.read('weftpilot.role-selection') ?? ''
  } catch {
    return ''
  }
}

export const rememberSelectedRole = (id: string): void => {
  try {
    roleDraftStorage.write('weftpilot.role-selection', id)
  } catch {
    /* 当前窗口仍可选择角色。 */
  }
}

/** 表单仅传递固定引用，技能可用性与内容摘要仍由内核核对。 */
export const selectedSkills = (form: FormData) =>
  form.getAll('skills').map((value) => {
    const [id, digest] = String(value).split('@')
    return { id: id!, digest: digest! }
  })
