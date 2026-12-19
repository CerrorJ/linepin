export const englishWorkflow: Record<string, string> = {
  '此执行者可改文件。只想提问时，请选择只读角色。':
    'This executor can edit files. Choose a read-only role for a question.',
  搜索对话: 'Search chats',
  搜索项目或对话: 'Search projects or conversations',
  没有匹配的对话: 'No matching conversations',
  单独追问: 'Ask separately',
  基于此结果继续: 'Continue from this result',
  参考上次交付: 'Previous delivery for reference',
  '在同一项目新建对话，仅带入下方文字，不继承工作目录，不改变原验收。':
    'Start a new conversation in this project with just the text below. The previous working directory and review decision stay separate.',
  新的问题或要求: 'Question or next steps',
  新建对话并执行: 'Start a new conversation and run',
  '内容较长，已截取前 12000 字符，请核对。':
    'Only the first 12,000 characters are included. Check before sending.',
  '验收仅记录决定，不会自动合并到项目。':
    'Approval records your decision. It does not merge this branch into the project.',
  '直接在原文件夹执行，没有差异记录。要求修改不会撤销已写入的文件。':
    'Ran in the original folder without a diff. Requesting changes does not undo file writes.',
  '没有文件差异，请核对上方回复。': 'No file changes to compare. Review the response above.',
  交付结果: 'Result',
  '描述要做的事，选择执行者。团队任务会先预览分工。':
    'Describe the work and choose an executor. Preview team steps before starting.',
  '团队成员不可用，请检查团队设置。': 'A member is unavailable. Check team settings.',
  '有依赖的步骤会在上游验收后继续。请核对分工和权限，确认后开始执行。':
    'Dependent steps wait for acceptance. Check assignments and permissions before starting.',
  确认分工并执行: 'Confirm and run',
  编辑分工与验收: 'Edit plan and criteria',
  '默认沿用以上目标作为验收条件。': 'The goal above is used as the default acceptance criteria.',
  按职责完成任务: 'Perform the task in your role',
  复核上游交付并按职责完善: 'Review and refine the previous delivery',
  原文件夹: 'Original folder',
  隔离分支: 'Isolated branch',
  可写入: 'Write access',
  自定义角色: 'Custom roles',
  请选择执行者: 'Choose an executor',
  团队协作: 'Teams',
  预览分工: 'Preview plan',
  '直接修改原文件，退回不会撤销':
    'Writes directly to your files. Requesting changes does not undo edits.',
  添加技能: 'Add skills',
  已绑定角色: 'Bound to',
  尚未绑定角色: 'No roles bound',
  '本机发现仅列出工具目录中的技能。要为角色固定技能，请先添加并安装，再到角色中选择。':
    'Local discovery lists skills in tool directories. To pin a skill to a role, install it here and select it in the role.',
  '在“技能”中添加并安装后，可在此绑定。':
    'Add and install a skill in Skills before binding it here.',
  '保存自定义角色后会调用模型试运行，通过后自动启用。':
    'Saving a custom role starts a model trial and enables it on success.',
  '自动试运行已关闭。保存自定义角色后，请手动试运行并启用。':
    'Automatic trials are off. Run a trial and enable your custom role after saving.',
  从列表移除: 'Remove from list',
  确认移除: 'Confirm removal',
}
