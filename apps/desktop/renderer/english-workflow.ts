export const englishWorkflow: Record<string, string> = {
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
  原文件夹: 'Original folder',
  隔离分支: 'Isolated branch',
  可写入: 'Write access',
  自定义角色: 'Custom roles',
  团队协作: 'Teams',
  '直接修改原文件，退回不会撤销':
    'Writes directly to your files. Requesting changes does not undo edits.',
  添加技能: 'Add skills',
  已绑定角色: 'Bound to',
  尚未绑定角色: 'No roles bound',
  '本机发现仅列出工具目录中的技能。要为角色固定技能，请先添加并安装，再到角色中选择。':
    'Local discovery lists skills in tool directories. To pin a skill to a role, install it here and select it in the role.',
  '在“技能”中添加并安装后，可在此绑定。':
    'Add and install a skill in Skills before binding it here.',
  从列表移除: 'Remove from list',
  确认移除: 'Confirm removal',
}
