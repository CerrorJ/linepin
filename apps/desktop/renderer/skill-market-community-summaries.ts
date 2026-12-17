import type { SkillSummary } from './skill-market-summaries'

export const communitySkillSummaries: Record<string, SkillSummary> = {
  'skill-creator': [
    '创建、测试和改进技能，比较不同版本的表现。',
    'Create, test, and refine skills and compare how different versions perform.',
  ],
  docx: [
    '读取、创建、编辑 Word 文档及模板，并处理文档结构。',
    'Read, create, and edit Word documents or templates and work with their structure.',
  ],
  xlsx: [
    '整理电子表格里的数据、公式和格式，并生成工作簿。',
    'Work with spreadsheet data, formulas, and formatting and generate workbooks.',
  ],
  pptx: [
    '制作、编辑和检查 PowerPoint 演示文稿及幻灯片。',
    'Create, edit, and inspect PowerPoint decks and individual slides.',
  ],
  pdf: [
    '提取 PDF 文字和表格，处理合并、拆分及页面操作。',
    'Extract text or tables from PDFs and split, merge, or manipulate pages.',
  ],
  'frontend-design': [
    '为前端界面确定视觉方向、排版和组件表现。',
    'Choose a visual direction, typography, and component treatment for a frontend.',
  ],
  'webapp-testing': [
    '用 Playwright 验证本地 Web 应用的交互、截图和浏览器日志。',
    'Test a local web app with Playwright and inspect interactions, screenshots, and browser logs.',
  ],
  'academy-guide': [
    '按问题查找合适的 Claude Academy 课程和教程。',
    'Find Claude Academy courses and tutorials suited to the question.',
  ],
  'algorithmic-art': [
    '使用 p5.js 和可复现的随机参数创作生成艺术。',
    'Create generative artwork with p5.js and reproducible randomness.',
  ],
  'brand-guidelines': [
    '将 Anthropic 的品牌配色和字体应用到设计材料。',
    'Apply Anthropic brand colors and typography to design materials.',
  ],
  'canvas-design': [
    '为海报、插图等静态视觉作品编排 PNG 或 PDF。',
    'Lay out posters, illustrations, and other static artwork as PNG or PDF.',
  ],
  'discernment-nudge': [
    '帮助读者在采用建议或草稿前识别需要验证的假设。',
    'Help readers identify assumptions to verify before acting on advice or a draft.',
  ],
  'internal-comms': [
    '撰写内部公告、进度更新和其他团队沟通材料。',
    'Draft internal announcements, progress updates, and team communications.',
  ],
  'mcp-builder': [
    '规划和实现 MCP 服务，让代理通过工具访问外部服务。',
    'Design and implement MCP services that give agents tool-based access to external services.',
  ],
  'slack-gif-creator': [
    '制作适合 Slack 的动图，并校验尺寸与动画约束。',
    'Build animated GIFs for Slack and validate their size and animation constraints.',
  ],
  'theme-factory': [
    '将预设配色和字体主题应用到报告、演示和网页。',
    'Apply preset colors and typography to reports, presentations, and web pages.',
  ],
  'web-artifacts-builder': [
    '用 React、Tailwind CSS 和 shadcn/ui 构建交互式网页作品。',
    'Build interactive web artifacts with React, Tailwind CSS, and shadcn/ui.',
  ],
  'systematic-debugging': [
    '先复现问题、收集证据并定位根因，再选择修复方案。',
    'Reproduce the issue, collect evidence, and isolate the root cause before selecting a fix.',
  ],
  'test-driven-development': [
    '以失败测试明确需求，再实现并重构。',
    'Specify behavior with a failing test, then implement and refactor.',
  ],
  brainstorming: [
    '通过提问和方案比较，把新想法整理为可讨论的设计。',
    'Turn a new idea into a design through clarifying questions and comparison of approaches.',
  ],
  'writing-plans': [
    '把已经确定的需求拆成可实施、可验证的步骤。',
    'Turn agreed requirements into implementation steps that can be verified.',
  ],
  'executing-plans': [
    '按计划逐步实施，并在检查点验证进展。',
    'Implement a plan in stages and verify progress at checkpoints.',
  ],
  'dispatching-parallel-agents': [
    '将没有共享状态或依赖的任务分派给不同代理。',
    'Assign independent tasks to separate agents when they have no shared state or dependencies.',
  ],
  'finishing-a-development-branch': [
    '测试通过后，判断如何合并、提交审查或整理开发分支。',
    'Choose how to merge, submit for review, or clean up a tested development branch.',
  ],
  'receiving-code-review': [
    '核对代码评审意见的依据，再决定如何处理。',
    'Verify the basis of code review feedback before acting on it.',
  ],
  'requesting-code-review': [
    '在交付或合并前发起代码评审，核对实现是否符合要求。',
    'Request review before delivery or merge to check the implementation against requirements.',
  ],
  'subagent-driven-development': [
    '按独立任务分派实施，并逐项检查交付结果。',
    'Delegate independent implementation tasks and review each result in turn.',
  ],
  'using-git-worktrees': [
    '为并行开发创建隔离的 Git 工作树并核对基线。',
    'Create isolated Git worktrees for parallel development and verify the baseline.',
  ],
  'verification-before-completion': [
    '在报告完成前运行相关检查并核对实际结果。',
    'Run the relevant checks and inspect their results before reporting completion.',
  ],
  'writing-skills': [
    '编写和修改技能，并在投入使用前验证触发和执行效果。',
    'Write or revise skills and verify triggering and behavior before use.',
  ],
  'engineering/code-review': [
    '按仓库规范和需求检查给定基线之后的改动。',
    'Review changes since a chosen baseline against repository standards and the specification.',
  ],
  'engineering/codebase-design': [
    '划分模块职责、设计接口，并改善可测试性。',
    'Clarify module responsibilities, design interfaces, and improve testability.',
  ],
  'engineering/diagnosing-bugs': [
    '有步骤地定位难复现的缺陷和性能回退。',
    'Investigate hard-to-reproduce bugs and performance regressions in a structured loop.',
  ],
  'engineering/domain-modeling': [
    '明确业务概念和术语，整理术语表及架构决策。',
    'Clarify domain concepts and record a glossary and architecture decisions.',
  ],
  'engineering/prototype': [
    '用可丢弃原型验证界面、状态模型或交互逻辑。',
    'Test a UI, state model, or interaction with a throwaway prototype.',
  ],
  'engineering/research': [
    '根据可信的一手资料调研技术问题，并把结论写入仓库。',
    'Research a technical question using trusted primary sources and record the findings in the repository.',
  ],
  'engineering/tdd': [
    '用测试先行的方式实现特性和修复缺陷。',
    'Develop features and fix bugs with a test-first workflow.',
  ],
  'engineering/wizard': [
    '生成交互式 Bash 向导，引导人工完成环境配置或账户授权。',
    'Generate an interactive Bash guide for setup or authorization steps a person needs to perform.',
  ],
  'misc/git-guardrails-claude-code': [
    '为 Claude Code 配置 Git 防护规则，阻止危险操作误执行。',
    'Configure Claude Code Git hooks to guard against unintended destructive commands.',
  ],
  'productivity/grilling': [
    '逐项追问计划中的假设、风险和未决选择。',
    'Stress-test a plan by examining its assumptions, risks, and open decisions.',
  ],
  'productivity/writing-for-agents': [
    '编写或改进技能说明，以及 AGENTS.md 等给代理阅读的文档。',
    'Write or improve skill instructions and agent-facing documents such as AGENTS.md.',
  ],
}
