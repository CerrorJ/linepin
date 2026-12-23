export const productErrors: Record<string, [string, string]> = {
  CREDENTIAL_STORAGE_UNAVAILABLE: [
    '系统加密存储不可用，无法保存或读取凭据',
    'System encryption is unavailable. Credentials cannot be saved or read.',
  ],
  MODEL_CONFIG_INVALID: [
    '模型配置与 CLI 或接口地址不兼容',
    'The model profile does not match the CLI or endpoint.',
  ],
  MODEL_CREDENTIAL_REQUIRED: [
    '模型配置尚未提供可用的安全凭据',
    'This model profile needs secure credentials.',
  ],
  CLI_MODEL_MISMATCH: [
    '所选模型配置与当前 CLI 不兼容',
    'The model profile does not match the CLI.',
  ],
  TEAM_CONFIG_INVALID: [
    '团队成员必须唯一，协调者必须在成员中',
    'Members must be unique and include the coordinator.',
  ],
  TEAM_NAME_TAKEN: [
    '团队名称已被其他团队使用，请修改名称后重试',
    'Another team already uses this name. Choose a different name and retry.',
  ],
  CROSS_PROJECT_REFERENCE: [
    '需求或依赖必须属于同一项目',
    'Requirements and dependencies must belong to the same project.',
  ],
  ROLE_DISABLED: ['该角色已停用，请先恢复使用', 'This role is disabled. Enable it first.'],
  ENGINE_REQUIRED: ['请先选择用哪个 CLI 执行', 'Choose a CLI to run with first.'],
  TASK_NOT_EXECUTABLE: [
    '成员的子任务由负责人安排，请在所属团队对话里继续',
    'The lead assigns member subtasks. Continue in the team conversation.',
  ],
  TASK_INPUT_CLOSED: [
    '对话已完成，请发送新消息后继续',
    'This conversation is finished. Send a new message to continue.',
  ],
  TASK_SUPPLEMENT_LIMIT: [
    '已达到单个任务的补充说明上限',
    'This task has reached its follow-up limit.',
  ],
  TEAM_PLAN_INVALID: [
    '团队计划包含重复或无效的子任务引用',
    'The plan contains duplicate or invalid subtask references.',
  ],
  TEAM_DEPENDENCY_CYCLE: ['子任务不能形成循环依赖', 'Subtasks cannot have circular dependencies.'],
  TEAM_NOT_STARTED: ['请先启动所属团队任务', 'Start the parent team task first.'],
  TASK_NOT_TEAM: ['该任务不是团队任务', 'This is not a team task.'],
  DEPENDENCY_NOT_ACCEPTED: [
    '上游子任务尚未通过人工验收',
    'An upstream subtask is awaiting acceptance.',
  ],
  DEPENDENCY_PROJECT_MISMATCH: [
    '上游交付不属于当前项目',
    'The upstream delivery belongs to another project.',
  ],
  DEPENDENCY_PATCH_CONFLICT: [
    '上游代码贡献存在冲突，执行目录已保留，未启动 CLI',
    'Upstream code contributions conflict. The worktree is preserved and no CLI was started.',
  ],
}
