/** 不选项目直接对话、执行用量与放开后的权限说明。 */
export const englishDirect: Record<string, string> = {
  默认工作目录: 'Default workspace',
  不选项目: 'No project',
  在哪里执行: 'Where to run',
  直接开始对话: 'Start a chat',
  '简单的任务不用建项目，可以直接开始对话。':
    'Simple tasks don’t need a project. You can start a chat right away.',
  需要时添加项目文件夹: 'Add a project folder when you need one',
  '对话会在这个文件夹里执行。普通文件夹会直接修改原文件；Git 仓库能让每次执行在独立分支里进行并显示改动。':
    'Chats run in that folder. Plain folders are edited in place. In a Git repository, each run gets its own branch and shows its changes.',
  查一个技术问题并给出结论: 'Research a technical question and give a conclusion',
  写一个小脚本并运行: 'Write a small script and run it',
  起草一份文档: 'Draft a document',
  '可修改的角色能运行命令和联网，沿用本机 CLI 的配置、MCP 和技能。命令以你的账号权限执行，不限于项目文件夹。':
    'Roles with edit access can run commands and use the network with your local CLI settings, MCP servers and skills. Commands run with your account’s permissions and are not limited to the project folder.',
  '可修改文件的角色还会用到本机 CLI 已安装的技能，不必在这里重复绑定。':
    'Roles with edit access also use the skills installed in your local CLI, so you don’t need to bind those here.',
  '连接后可以在私聊里直接派活：发消息新建对话，引用消息或在话题里追问会接着做。应用启动时自动连接。项目话题群在项目设置中关联。断开会暂停共用此机器人的项目同步，已在途的消息仍可能送达。':
    'Once connected, you can assign work in a direct message: send a message to start a chat, or reply to one to continue it. The bot reconnects when the app starts. Link project topic groups in project settings. Disconnecting pauses sync for projects that share this bot. Messages already in transit may still arrive.',
  '本次用量 N tokens': 'This run: N tokens',
  '会话累计 N tokens': 'Session total: N tokens',
  '上下文 N%': 'Context N%',
  '上下文约 N tokens': 'Context about N tokens',
  输入: 'Input',
  输出: 'Output',
  缓存读取: 'Cache read',
  缓存写入: 'Cache write',
  上下文: 'Context',
}
