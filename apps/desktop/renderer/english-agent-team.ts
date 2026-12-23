/** 角色与 CLI 分离、对话续接和团队自主协作的界面文案；用户输入和交付原文不翻译。 */
export const englishAgentTeam: Record<string, string> = {
  '执行 CLI': 'CLI',
  '对话开始后 CLI 固定，模型可以更换':
    'The CLI is fixed once a conversation starts. You can still change the model.',
  'CLI 模型': 'CLI models',
  '读取失败，点此重试': 'Could not read models. Retry',
  默认模型: 'Default model',
  角色默认: 'Role default',
  默认强度: 'Default effort',
  低强度: 'Low effort',
  中强度: 'Medium effort',
  高强度: 'High effort',
  超高强度: 'Extra high effort',
  最高强度: 'Max effort',
  'Ultra（自动拆分任务）': 'Ultra (delegates subtasks)',
  当前模型不支持: 'Not supported by this model',
  当前模型不能调整强度: 'This model has no adjustable effort',
  读取模型支持的强度: 'Load effort levels for this model',
  不指定角色: 'No role',
  角色或团队: 'Role or team',
  '这次想让 N 做什么？': 'What should N do?',
  '描述要交给「N」做的事': 'Describe the work for “N”',
  '描述目标，由「N」的负责人安排协作': 'Describe the goal. The lead of “N” will arrange the work.',
  '描述要做的事，选好 CLI 就能开始；需要固定职责时再选角色。':
    'Describe the work and pick a CLI to start. Choose a role when you need set responsibilities.',
  '分工说明（可选）': 'Guidance for the lead (optional)',
  '例如：先让设计出方案，再开发，最后由测试复核':
    'For example: design first, then development, then a test review',
  '不填时由负责人决定派给谁、分几步，并在团队内部验收。':
    'If left empty, the lead decides who does what and the team reviews its own work.',
  '准备 CLI': 'Set up a CLI',
  '还没有找到可用的 CLI': 'No CLI found yet',
  '检测本机的 Claude Code 与 Codex，找到后就能直接对话。':
    'Check this computer for Claude Code and Codex. Once found, you can start chatting.',
  '本机装好并登录 Claude Code 或 Codex，就可以在输入框里直接选用。':
    'Install and sign in to Claude Code or Codex on this computer, then pick it in the message box.',
  '换 CLI 或角色另开对话': 'New chat with another CLI or role',
  '接着说，会沿用之前的上下文和改动': 'Keep going. Earlier context and changes carry over.',
  要求修改并继续: 'Request changes and continue',
  '补充要求，负责人下次接手时带上': 'Add a note for the lead’s next turn',
  发送给负责人: 'Send to lead',
  '已发给负责人，下次接手时处理': 'Sent. The lead will pick it up on the next turn.',
  带上补充继续: 'Continue with your notes',
  '改动保留在隔离分支，不会自动合并到项目。':
    'Changes stay on an isolated branch. They are not merged into the project automatically.',
  '由团队自行验收，没有人工验收记录。':
    'Reviewed within the team. There is no manual review record.',
  成员执行中: 'Members working',
  '负责人独立完成，没有派给成员。': 'The lead finished alone without assigning members.',
  '负责人正在处理，还没有派给成员。': 'The lead is working and has not assigned members yet.',
  在右侧展开交接: 'Show handoffs',
  查看改动: 'View changes',
  复核: 'Review',
  已复核: 'Reviewed',
  复核后又有改动: 'Changed after review',
  未安排复核: 'No review arranged',
  交接记录: 'Handoffs',
  协作轮次: 'Rounds',
  '还没有交接。': 'No handoffs yet.',
  已交回负责人: 'Returned to lead',
  接替: 'Replaces',
  派活要求: 'Assignment',
  成员交回的结果: 'Result returned',
  '跟随负责人的 CLI': 'Uses the lead’s CLI',
  '负责人自动加入团队，由负责人决定派给谁并在团队内验收。已有对话保留原来的团队版本。':
    'The lead joins the team, assigns the work and reviews it within the team. Existing conversations keep their team version.',
  '在新对话里选择团队即可开始：负责人自行派活、收回结果并验收，只在需要你决定时才打断你。':
    'Pick a team in a new chat to start. The lead assigns work, collects results and reviews them, and only interrupts you when a decision is yours.',
  '角色、任务与技能版本可用': 'Role, task and skill versions are available',
  沿用这段对话的工作目录和已有改动: 'Continues in this conversation’s directory with its changes',
  '同一工作目录正在使用，结束后自动开始':
    'This directory is in use. It starts automatically when free.',
  '本机执行已满，空出后自动开始':
    'This computer is at capacity. It starts automatically when a slot frees up.',
  '角色「N」已停用': 'Role “N” is disabled',
  恢复使用并继续: 'Enable and continue',
  恢复使用: 'Enable',
  停用: 'Disable',
  历史试运行: 'Past trial runs',
  '有状态未知的旧试运行，请在“历史试运行”中核对。':
    'An old trial run has an unknown state. Check it under “Past trial runs”.',
  '角色保存后即可使用，不再需要试运行。以下是升级前的记录。':
    'Roles are ready once saved and no longer need trial runs. These records are from earlier versions.',
  '对话时选择 CLI': 'CLI chosen per chat',
  默认引擎: 'Default engine',
  '默认 CLI': 'Default CLI',
  '不预设，开始对话时选择': 'None. Choose when starting a chat',
  分组: 'Group',
  '分组（可选）': 'Group (optional)',
  '例如：开发': 'For example: Development',
  '团队协作时，成员的模型服务受限会由同组的其他成员接替。':
    'In a team, another member of the same group takes over when a member’s model service is limited.',
  'Git 项目的修改只发生在该对话的隔离分支；普通文件夹会直接修改原文件。':
    'In Git projects, changes stay on the conversation’s isolated branch. Plain folders are edited directly.',
  '复制职责、默认引擎、技能引用、权限和分组，不复制任务或飞书应用。':
    'Copies responsibilities, default engine, skill references, permission and group. Tasks and the Feishu app are not copied.',
  '来源在此期间更新会拒绝复制，不会悄悄改用新版本。':
    'If the source changes meanwhile, the copy is rejected instead of silently using the new version.',
  复制角色: 'Copy role',
  '草稿对应的角色版本不可用，不能保存；表单仍保留。':
    'The role version for this draft is unavailable, so it cannot be saved. The form is kept.',
  '角色已保存，可以使用': 'Role saved and ready',
  '新对话和团队可以直接选用；已有执行保留当时的配置。':
    'New chats and teams can use it right away. Existing runs keep their configuration.',
  '角色说明谁来做：职责、技能和权限。用哪个 CLI 和模型，在开始对话时选。':
    'A role defines who does the work: responsibilities, skills and permission. Choose the CLI and model when you start a chat.',
  '不建角色也能直接用 CLI 对话。需要固定职责、技能或权限时再创建。':
    'You can chat with a CLI without a role. Create one when you need set responsibilities, skills or permission.',
  确认删除角色: 'Confirm deleting role',
  '需要你批准、回答或验收时，会出现在这里。':
    'Items appear here when they need your approval, answer or review.',
  '登录检查使用 CLI 默认账户，不验证模型连接。':
    'The sign-in check uses the CLI’s default account and does not verify the model connection.',
  '修改接口地址需重新填写密钥；旧版本继续使用原密钥。':
    'Changing the endpoint requires the key again. Earlier versions keep the original key.',
  '模型和推理强度是否可用，以实际执行结果为准。':
    'Whether a model and effort level work is only known from a real run.',
  '已使用此配置的角色和对话会继续使用原版本。':
    'Roles and conversations already using this profile keep their version.',
  '每次执行都会带上项目说明，可写背景、约定和注意事项。':
    'Project notes are included in every run. Use them for background, conventions and caveats.',
  '该角色已删除。': 'This role was deleted.',
  '该角色已停用。': 'This role is disabled.',
  '协作达到轮次上限，成员的结果已保留。发一条消息就能接着做。':
    'The team reached its round limit. Member results are kept. Send a message to continue.',
  '负责人提交的派活内容不完整，可以重新执行。':
    'The lead’s assignment was incomplete. You can run it again.',
  '模型服务正在限流，请稍后重试或换一个模型。':
    'The model service is rate limiting. Retry later or switch models.',
  '模型额度已用完，请等待恢复或换一个模型。':
    'The model quota is used up. Wait for it to reset or switch models.',
  '模型服务的余额或订阅不可用，请检查账户。':
    'The model service balance or subscription is unavailable. Check your account.',
  '模型服务拒绝了登录或密钥，请重新登录 CLI 或检查密钥。':
    'The model service rejected the sign-in or key. Sign in to the CLI again or check the key.',
  '模型名称或服务地址不可用，请检查模型配置。':
    'The model name or endpoint is unavailable. Check the model profile.',
  '模型服务暂时不可用，请稍后重试。': 'The model service is temporarily unavailable. Retry later.',
}
