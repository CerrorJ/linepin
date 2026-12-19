export const feishuErrors: Record<string, [string, string]> = {
  FEISHU_GROUP_INVALID: [
    '请检查群 ID、话题模式、机器人入群状态和读取群信息权限。',
    'Check the chat ID, topic mode, bot membership and chat read permission.',
  ],
  FEISHU_GROUP_UNCERTAIN: [
    '建群结果待核对。请先在飞书确认，如已建群请用群 ID 关联。',
    'Check Feishu before retrying. If the group exists, link it by chat ID.',
  ],
  FEISHU_GROUP_IN_USE: ['该群已关联其他项目。', 'This group is already linked to another project.'],
  FEISHU_APP_IN_USE: [
    '该飞书应用已属于其他角色或工作空间连接，请使用独立应用',
    'This Feishu app belongs to another role or workspace channel. Use a dedicated app.',
  ],
  FEISHU_APP_SECRET_REQUIRED: [
    '更换 App ID 后请填写新应用的 App Secret，不能复用原应用密钥',
    'Enter the new app’s App Secret after changing App ID. The previous app’s secret cannot be reused.',
  ],
  FEISHU_NOT_CONFIGURED: [
    '请先填写并启用专用开发飞书应用绑定',
    'Configure and enable a dedicated development app binding first.',
  ],
  FEISHU_IDENTITY_MISMATCH: [
    '飞书应用、租户、所有者、会话或绑定版本不匹配',
    'The Feishu app, tenant, owner, chat, or binding version does not match.',
  ],
  FEISHU_NETWORK_FAILED: [
    '飞书连接或消息请求未完成，业务状态已保留',
    'The Feishu connection or message request did not complete. Business state is preserved.',
  ],
  FEISHU_DELIVERY_UNCERTAIN: [
    '消息首次发送结果待确认，已停止超过去重期限的自动重发',
    'The initial message result is uncertain. Automatic retries beyond the deduplication window are blocked.',
  ],
}
