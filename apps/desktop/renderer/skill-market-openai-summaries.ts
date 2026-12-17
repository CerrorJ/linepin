import type { SkillSummary } from './skill-market-summaries'

export const openaiPluginSummaries: Record<string, SkillSummary> = {
  'openai-developers/skills/build-chatgpt-app': [
    '通过 MCP 服务和组件界面创建、重构及调试 ChatGPT 应用。',
    'Build and troubleshoot ChatGPT apps that combine an MCP server with a widget interface.',
  ],
  'openai-developers/skills/chatgpt-app-submission': [
    '检查 ChatGPT 应用并整理上架资料和测试用例。',
    'Review a ChatGPT app and prepare its submission metadata and test cases.',
  ],
  'cloudflare/skills/agents-sdk': [
    '在 Cloudflare Workers 上构建带持久状态、实时通信和计划任务的代理。',
    'Build stateful agents on Cloudflare Workers with real-time communication and scheduled jobs.',
  ],
  'cloudflare/skills/wrangler': [
    '使用 Wrangler 开发、部署和管理 Cloudflare Workers 及其资源。',
    'Use Wrangler to develop and deploy Workers and manage their Cloudflare resources.',
  ],
  'supabase/skills/supabase': [
    '使用 Supabase 数据库、身份认证、存储及边缘函数。',
    'Work with Supabase databases, authentication, storage, and edge functions.',
  ],
  'supabase/skills/supabase-postgres-best-practices': [
    '审查和优化 Postgres 查询、索引、数据表和连接配置。',
    'Review and tune Postgres queries, indexes, table design, and connection settings.',
  ],
  'expo/skills/expo-ui-jetpack-compose': [
    '在 Expo 应用中使用 Jetpack Compose 组件和修饰符。',
    'Use Jetpack Compose components and modifiers in an Expo app.',
  ],
  'expo/skills/expo-ui-swift-ui': [
    '在 Expo 应用中使用 SwiftUI 组件和修饰符。',
    'Use SwiftUI components and modifiers in an Expo app.',
  ],
  'test-android-apps/skills/android-emulator-qa': [
    '在 Android 模拟器上验证功能流程，采集截图、界面树和日志。',
    'Test Android feature flows in an emulator using screenshots, UI trees, and logs.',
  ],
  'posthog/skills/posthog': [
    '分析 PostHog 数据，查询事件并管理功能开关和实验。',
    'Analyze PostHog events and manage feature flags and experiments.',
  ],
  'zoom/skills/build-zoom-meeting-app': [
    '将 Zoom 会议嵌入应用，并选择合适的会议集成方式。',
    'Embed Zoom meetings in an app and choose an appropriate meeting integration.',
  ],
  'mixpanel-headless/skills/dashboard-expert': [
    '创建、维护和分析 Mixpanel 仪表盘及其中的报表。',
    'Build, maintain, and analyze Mixpanel dashboards and their reports.',
  ],
}

export const openaiArchiveSummaries: Record<string, SkillSummary> = {
  'openai-docs': [
    '查询 OpenAI 官方文档和 API 用法，了解模型选型与迁移。',
    'Look up official OpenAI documentation, API usage, model choices, and migration guidance.',
  ],
  pdf: [
    '读取、生成或审校 PDF，并通过页面渲染检查排版。',
    'Read, generate, or review PDFs and check their layout visually by rendering pages.',
  ],
  playwright: [
    '用 Playwright 操作浏览器，测试页面流程并采集截图。',
    'Drive a browser with Playwright to test page flows and capture screenshots.',
  ],
  'gh-fix-ci': [
    '查看 GitHub Actions 检查日志并定位拉取请求的构建失败。',
    'Inspect GitHub Actions logs and diagnose failed pull request checks.',
  ],
  'jupyter-notebook': [
    '创建或编辑用于实验、探索和教程的 Jupyter Notebook。',
    'Create or edit Jupyter notebooks for experiments, exploration, and tutorials.',
  ],
  'notion-spec-to-implementation': [
    '将 Notion 中的需求文档转成实施计划、任务和进展记录。',
    'Turn Notion specifications into implementation plans, tasks, and progress tracking.',
  ],
  'security-threat-model': [
    '基于仓库分析信任边界、资产和滥用路径，整理缓解措施。',
    'Document repository trust boundaries, assets, abuse scenarios, and mitigations.',
  ],
  'aspnet-core': [
    '构建和审查 ASP.NET Core 的 Web 应用、页面和接口。',
    'Build and review ASP.NET Core web applications, pages, and APIs.',
  ],
  'chatgpt-apps': [
    '使用 ChatGPT Apps SDK、MCP 服务和界面组件搭建应用。',
    'Build apps using the ChatGPT Apps SDK, MCP services, and interface widgets.',
  ],
  'cli-creator': [
    '将 API、SDK 或脚本整理成可组合的命令行工具。',
    'Turn an API, SDK, or script into a composable command-line tool.',
  ],
  'define-goal': [
    '把模糊的需求整理成可衡量的目标与完成条件。',
    'Turn a vague request into a measurable goal and clear completion criteria.',
  ],
  'gh-address-comments': [
    '查看并逐项处理当前 GitHub 拉取请求里的评审意见。',
    'Review and address comments on the current GitHub pull request.',
  ],
  'hatch-pet': [
    '制作和检查 Codex 动画宠物及其精灵图。',
    'Create and validate animated Codex pets and their sprite sheets.',
  ],
  linear: [
    '管理 Linear 中的工单、项目和团队工作流。',
    'Manage Linear issues, projects, and team workflows.',
  ],
  'migrate-to-codex': [
    '把兼容的说明、技能和 MCP 配置迁移到 Codex。',
    'Migrate compatible instructions, skills, and MCP configuration to Codex.',
  ],
  'netlify-deploy': [
    '使用 Netlify CLI 连接站点并创建预览或正式部署。',
    'Connect a site with the Netlify CLI and create preview or production deployments.',
  ],
  'notion-knowledge-capture': [
    '把讨论和决定整理成 Notion 知识库页面。',
    'Turn conversations and decisions into organized Notion knowledge pages.',
  ],
  'notion-meeting-intelligence': [
    '结合 Notion 内容准备会议议程、预读材料与参会背景。',
    'Use Notion context to prepare meeting agendas, pre-reads, and attendee briefs.',
  ],
  'notion-research-documentation': [
    '汇总多个 Notion 页面，编写带出处的调研报告。',
    'Synthesize multiple Notion sources into referenced research documents.',
  ],
  'playwright-interactive': [
    '在持续的浏览器或 Electron 会话中迭代调试界面。',
    'Keep a browser or Electron session open for iterative UI debugging.',
  ],
  'render-deploy': [
    '为 Render 部署生成 Blueprint 并整理所需的服务配置。',
    'Prepare Render Blueprints and the service configuration needed for deployment.',
  ],
  screenshot: [
    '捕获桌面、应用窗口或指定区域的截图。',
    'Capture a desktop, application window, or selected screen region.',
  ],
  'security-best-practices': [
    '按语言和框架审查代码的安全实践，并给出修正建议。',
    'Review language- and framework-specific security practices and suggest fixes.',
  ],
  'security-ownership-map': [
    '用 Git 历史分析敏感代码的维护归属和人员集中风险。',
    'Use Git history to map sensitive-code ownership and concentration risk.',
  ],
  sentry: [
    '查看 Sentry 错误及事件，汇总最近的生产问题。',
    'Inspect Sentry errors and events and summarize recent production issues.',
  ],
  speech: [
    '使用 OpenAI 音频 API 生成语音旁白和无障碍朗读。',
    'Generate spoken narration and accessibility audio with the OpenAI Audio API.',
  ],
  transcribe: [
    '把录音和视频音轨转换为文字，并可标注说话人。',
    'Transcribe recordings or video audio, with optional speaker labels.',
  ],
  'vercel-deploy': [
    '将站点部署到 Vercel 并生成可分享的预览地址。',
    'Deploy sites to Vercel and produce shareable preview links.',
  ],
  'winui-app': [
    '使用 C#、WinUI 3 和 Windows App SDK 创建桌面应用。',
    'Build Windows desktop apps with C#, WinUI 3, and the Windows App SDK.',
  ],
}
