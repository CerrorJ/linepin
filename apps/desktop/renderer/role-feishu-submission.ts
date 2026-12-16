import type { RoleVersion } from '@linepin/agent-team-kernel/protocol'
import type { RoleSubmission } from '../../../packages/kernel-client/bridge-contract'

/** 不规范化身份/引用，不保存明文到草稿；格式与归属仍交给宿主和内核验证。 */
export const roleFeishuSubmission = (
  form: FormData,
  role: RoleVersion | undefined,
): Pick<RoleSubmission, 'feishu' | 'feishuSecret' | 'feishuPairingId'> => {
  const mode = rawField(form, 'feishuMode') || 'inherit'
  const pairingId = rawField(form, 'roleFeishuPairingId')
  if (pairingId) return { feishuPairingId: pairingId }
  if (mode === 'paired') return role?.feishuBinding ? {} : { feishu: null }
  if (mode === 'inherit') return {}
  if (mode === 'none') return { feishu: null }
  return manualSubmission(form, role)
}

const manualSubmission = (form: FormData, role: RoleVersion | undefined) => {
  const secret = rawField(form, 'roleFeishuSecret')
  return {
    feishu: {
      appId: rawField(form, 'feishuAppId'),
      tenantKey: rawField(form, 'feishuTenantKey'),
      ownerOpenId: rawField(form, 'feishuOwnerOpenId'),
      chatId: rawField(form, 'feishuChatId'),
      credentialRef: role?.feishuBinding?.credentialRef ?? '',
      enabled: form.has('feishuEnabled'),
    },
    ...(secret ? { feishuSecret: secret } : {}),
  }
}

const rawField = (form: FormData, name: string): string => String(form.get(name) ?? '')
