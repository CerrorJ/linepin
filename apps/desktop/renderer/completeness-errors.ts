/** 合并、清理、附件与打开文件的错误；用户按提示处理后可以重试。 */
export const completenessErrors: Record<string, [string, string]> = {
  MERGE_SOURCE_CHANGED: [
    '交付后执行目录或分支已改变。请在原对话重新核对并交付。',
    'The source changed after delivery. Recheck and deliver again in this thread.',
  ],
  MERGE_TARGET_CHANGED: [
    '目标版本或合并结果已变化，请重新打开预览。',
    'The target or merge result changed. Reopen the preview.',
  ],
  HANDOFF_WORKSPACE_MISSING: [
    '原工作目录不可用，请先恢复目录再交接。',
    'Restore the original workspace before handing off.',
  ],
  MERGE_CONFLICT: [
    '改动与项目当前分支有冲突，没有合并，项目文件没有变化。可以在对话里让执行者先解决冲突。',
    'The changes conflict with the current branch. Nothing was merged and your files are unchanged. You can ask the agent to resolve the conflicts first.',
  ],
  MERGE_BRANCH_CHANGED: [
    '项目当前分支已切换，请核对后重新合并。',
    'The project is on a different branch now. Check it, then merge again.',
  ],
  MERGE_LOCAL_CHANGES: [
    '项目里未提交的改动会被覆盖，没有合并。请先提交或移走这些改动。',
    'Merging would overwrite uncommitted changes, so nothing was merged. Commit or move them first.',
  ],
  MERGE_NOT_ACCEPTED: ['请先验收通过，再合并。', 'Accept the result before merging.'],
  MERGE_NOTHING: ['没有可以合并的改动。', 'There are no changes to merge.'],
  MERGE_PROJECT_BUSY: [
    '该项目有执行正在排队，请等它开始后再合并。',
    'A run is queued for this project. Merge after it starts.',
  ],
  MERGE_SOURCE_MISSING: [
    '执行目录和执行分支都已不在，无法合并。',
    'The run folder and branch no longer exist, so nothing can be merged.',
  ],
  MERGE_UNSUPPORTED: [
    '无法计算合并结果，请确认 Git 为 2.38 或更高版本。',
    'The merge could not be prepared. Git 2.38 or later is required.',
  ],
  GIT_IDENTITY_REQUIRED: [
    '请先为 Git 设置提交用的姓名和邮箱（user.name 和 user.email）。',
    'Set your Git commit name and email (user.name and user.email) first.',
  ],
  WORKSPACE_NOT_RELEASABLE: [
    '对话完成或移除、且执行已结束后才能清理。',
    'You can clean this up after the conversation is done or removed and its runs have ended.',
  ],
  ATTACHMENT_SIZE_LIMIT: [
    '附件为空或超过 10 MB，请放进项目文件夹后再引用。',
    'The attachment is empty or larger than 10 MB. Put it in the project folder and refer to it instead.',
  ],
  ATTACHMENT_NOT_FOUND: [
    '附件已不可用，请移除后重新添加。',
    'An attachment is no longer available. Remove it and add it again.',
  ],
}
