/** 合并、逐行评论、重命名与磁盘清理的界面文案。 */
export const englishCompleteness: Record<string, string> = {
  合并到项目: 'Merge into project',
  合并: 'Merge',
  合并到当前分支: 'Into current branch',
  已合并到: 'Merged into',
  '有冲突时不会合并，项目文件保持不变。':
    'If there are conflicts, nothing is merged and your files stay as they are.',
  '项目当前不在任何分支上，请先切换到要合并的分支。':
    'The project is not on a branch. Switch to the branch you want to merge into first.',
  '项目里有未提交的改动。它们会保留；如果涉及同一文件，合并不会进行。':
    'The project has uncommitted changes. They are kept. If they touch the same files, the merge will not run.',
  '验收后可以再决定是否合并到项目。': 'After accepting, you can decide whether to merge.',
  '评论第 N 行': 'Comment on line N',
  评论这一行: 'Comment on this line',
  对这一行的意见: 'Comment on this line',
  添加意见: 'Add comment',
  '会一并提交 N 条行评论': 'Line comments included: N',
  '意见太长，请精简后再提交。': 'The feedback is too long. Shorten it and try again.',
  在编辑器中打开: 'Open in editor',
  '没有找到支持的编辑器，已在文件夹中显示。':
    'No supported editor was found, so the file is shown in its folder.',
  '无法打开这个文件，它可能已被删除或移动。':
    'This file could not be opened. It may have been deleted or moved.',
  打开改动文件时使用: 'Open changed files with',
  重命名: 'Rename',
  重命名对话: 'Rename conversation',
  对话标题: 'Conversation title',
  对话占用的磁盘空间: 'Disk space used by conversations',
  '每段对话在自己的目录里修改代码。清理会删除该目录，包括安装的依赖和构建产物；改动保存在执行分支，之后仍可继续对话或合并。':
    'Each conversation edits code in its own folder. Cleaning up deletes that folder, including installed dependencies and build output. Changes stay on the run branch, so you can still continue or merge later.',
  '没有读到占用情况，请重试。': 'Could not read disk usage. Try again.',
  '正在统计…': 'Calculating…',
  '没有需要清理的目录。': 'Nothing to clean up.',
  '清理 N 个已合并的': 'Clean up merged (N)',
  清理: 'Clean up',
  对话完成后才能清理: 'Available after the conversation is done',
  已合并: 'Merged',
  未合并: 'Not merged',
  附件: 'Attachments',
  移除附件: 'Remove attachment',
  '正在添加附件…': 'Adding attachments…',
  '附件没有保存，请重试': 'The attachment was not saved. Try again.',
  '一次最多带 10 个附件': 'You can attach up to 10 files at a time.',
  添加图片或文件: 'Add images or files',
  '添加图片或文件，也可以粘贴或拖入': 'Add images or files. You can also paste or drop them.',
  用量: 'Usage',
  '按 CLI 回报的数字统计，包含缓存读取。实际费用以服务商账单为准。':
    'Based on what each CLI reports, including cache reads. Your provider’s bill is the actual cost.',
  时间范围: 'Period',
  今天: 'Today',
  '近 7 天': 'Last 7 days',
  本月: 'This month',
  全部时间: 'All time',
  'N 次执行': 'N runs',
  '另有 N 次执行没有可用的数字，未计入。': 'Runs without usable numbers, not counted: N',
  '按 CLI': 'By CLI',
  按项目: 'By project',
  '每月用量提醒（百万 tokens，留空不提醒）':
    'Monthly usage reminder (million tokens, leave empty for none)',
  '只在界面里提醒，不会停止执行，也不影响服务商的额度。':
    'This only shows a reminder. It does not stop runs or change your provider’s limits.',
  '本月已用 N tokens，超过了你设的提醒线。':
    'You have used N tokens this month, which is over your reminder level.',
  本月不再提醒: 'Dismiss for this month',
}
