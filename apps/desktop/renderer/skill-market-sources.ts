import type { SkillCatalogEntry } from './skill-catalog'
import { skillSummaryFor, type SkillSummary } from './skill-market-summaries'

type License = 'Apache-2.0' | 'MIT'

export interface MarketSource {
  id: string
  name: string
  label?: string
  repository: string
  commit: string
}

type Listing = [
  directory: string,
  title: string,
  options?: { license?: License; licensePath?: string },
]

interface SourceCatalog {
  source: MarketSource
  directory: string
  license: License
  repositoryLicense?: string
  skills: Listing[]
}

export interface MarketPreset {
  source: MarketSource
  directory: string
  title: string
  summary: SkillSummary
  license: License
  licensePath: string
}

// 只随应用发布目录索引。每项的目录、许可证和大小均按对应提交核对，下载仍走内核。
const catalogs: SourceCatalog[] = [
  {
    source: {
      id: '71acf4e6-25a5-45d0-8248-83694b220e3f',
      name: 'OpenAI Plugins',
      repository: 'https://github.com/openai/plugins',
      commit: 'b81fd9eb0c96f5cfa06cab4479560bdec4c52592',
    },
    directory: 'plugins',
    license: 'Apache-2.0',
    skills: [
      ['openai-developers/skills/build-chatgpt-app', 'Build a ChatGPT App'],
      ['openai-developers/skills/chatgpt-app-submission', 'ChatGPT App Submission'],
      ['cloudflare/skills/agents-sdk', 'Cloudflare Agents SDK'],
      ['cloudflare/skills/wrangler', 'Cloudflare Wrangler'],
      [
        'supabase/skills/supabase',
        'Supabase',
        { license: 'MIT', licensePath: 'plugins/supabase/LICENSE' },
      ],
      [
        'supabase/skills/supabase-postgres-best-practices',
        'Supabase Postgres Best Practices',
        {
          license: 'MIT',
          licensePath: 'plugins/supabase/LICENSE',
        },
      ],
      [
        'expo/skills/expo-ui-jetpack-compose',
        'Expo UI for Jetpack Compose',
        { license: 'MIT', licensePath: 'plugins/expo/LICENSE' },
      ],
      [
        'expo/skills/expo-ui-swift-ui',
        'Expo UI for SwiftUI',
        { license: 'MIT', licensePath: 'plugins/expo/LICENSE' },
      ],
      ['test-android-apps/skills/android-emulator-qa', 'Android Emulator QA'],
      ['posthog/skills/posthog', 'PostHog', { license: 'MIT' }],
      [
        'zoom/skills/build-zoom-meeting-app',
        'Build a Zoom Meeting App',
        { license: 'MIT', licensePath: 'plugins/zoom/LICENSE' },
      ],
      [
        'mixpanel-headless/skills/dashboard-expert',
        'Mixpanel Dashboards',
        { license: 'MIT', licensePath: 'plugins/mixpanel-headless/LICENSE' },
      ],
    ],
  },
  {
    source: {
      id: 'b08d3541-e8a9-41cd-8598-2993fc5d8e06',
      name: 'OpenAI',
      label: 'OpenAI Skills（历史目录）',
      repository: 'https://github.com/openai/skills',
      commit: '49f948faa9258a0c61caceaf225e179651397431',
    },
    directory: 'skills/.curated',
    license: 'Apache-2.0',
    skills: [
      ['openai-docs', 'OpenAI Docs'],
      ['pdf', 'PDF Tools'],
      ['playwright', 'Playwright'],
      ['gh-fix-ci', 'GitHub Actions Diagnostics'],
      ['jupyter-notebook', 'Jupyter Notebook'],
      ['notion-spec-to-implementation', 'Notion Spec to Implementation', { license: 'MIT' }],
      ['security-threat-model', 'Security Threat Modeling'],
      ['aspnet-core', 'ASP.NET Core'],
      ['chatgpt-apps', 'ChatGPT Apps'],
      ['cli-creator', 'CLI Creator'],
      ['define-goal', 'Define a Goal'],
      ['gh-address-comments', 'GitHub Review Comments'],
      ['hatch-pet', 'Hatch a Pet'],
      ['linear', 'Linear'],
      ['migrate-to-codex', 'Migrate to Codex'],
      ['netlify-deploy', 'Netlify Deployment'],
      ['notion-knowledge-capture', 'Notion Knowledge Capture', { license: 'MIT' }],
      ['notion-meeting-intelligence', 'Notion Meeting Intelligence', { license: 'MIT' }],
      ['notion-research-documentation', 'Notion Research Documentation', { license: 'MIT' }],
      ['playwright-interactive', 'Playwright Interactive'],
      ['render-deploy', 'Render Deployment'],
      ['screenshot', 'Screenshots'],
      ['security-best-practices', 'Security Best Practices'],
      ['security-ownership-map', 'Security Ownership Map'],
      ['sentry', 'Sentry'],
      ['speech', 'Speech Synthesis'],
      ['transcribe', 'Audio Transcription'],
      ['vercel-deploy', 'Vercel Deployment', { license: 'MIT' }],
      ['winui-app', 'WinUI Apps'],
    ],
  },
  {
    source: {
      id: 'f96f9e36-e274-41ac-a44c-d5191edccf94',
      name: 'Anthropic',
      repository: 'https://github.com/anthropics/skills',
      commit: 'c82f95bc9d46711013adb11f692bcd915f559ce0',
    },
    directory: 'skills',
    license: 'Apache-2.0',
    skills: [
      ['skill-creator', 'Skill Creator'],
      ['docx', 'Word Documents'],
      ['xlsx', 'Excel Spreadsheets'],
      ['pptx', 'PowerPoint Presentations'],
      ['pdf', 'PDF Documents'],
      ['frontend-design', 'Frontend Design'],
      ['webapp-testing', 'Web App Testing'],
      ['academy-guide', 'Claude Academy Guide'],
      ['algorithmic-art', 'Algorithmic Art'],
      ['brand-guidelines', 'Brand Guidelines'],
      ['canvas-design', 'Canvas Design'],
      ['discernment-nudge', 'Critical Thinking'],
      ['internal-comms', 'Internal Communications'],
      ['mcp-builder', 'MCP Server Builder'],
      ['slack-gif-creator', 'Slack GIF Creator'],
      ['theme-factory', 'Theme Factory'],
      ['web-artifacts-builder', 'Web Artifacts Builder'],
    ],
  },
  {
    source: {
      id: 'fba666ec-817e-4707-91bf-ba739768881c',
      name: 'Superpowers',
      repository: 'https://github.com/obra/superpowers',
      commit: '522986dabe61efd8bee711a6ffe30df679cf6195',
    },
    directory: 'skills',
    license: 'MIT',
    repositoryLicense: 'LICENSE',
    skills: [
      ['systematic-debugging', 'Systematic Debugging'],
      ['test-driven-development', 'Test-Driven Development'],
      ['brainstorming', 'Brainstorming'],
      ['writing-plans', 'Writing Plans'],
      ['executing-plans', 'Executing Plans'],
      ['dispatching-parallel-agents', 'Dispatching Parallel Agents'],
      ['finishing-a-development-branch', 'Finishing a Development Branch'],
      ['receiving-code-review', 'Receiving Code Review'],
      ['requesting-code-review', 'Requesting Code Review'],
      ['subagent-driven-development', 'Subagent-Driven Development'],
      ['using-git-worktrees', 'Using Git Worktrees'],
      ['verification-before-completion', 'Verification Before Completion'],
      ['writing-skills', 'Writing Skills'],
    ],
  },
  {
    source: {
      id: '04b41af6-edc0-4dbe-9cee-29c0dbfd48d3',
      name: 'Matt Pocock',
      repository: 'https://github.com/mattpocock/skills',
      commit: '0cf239c83ccd814b53e8d526dd7bef0e9a49aca3',
    },
    directory: 'skills',
    license: 'MIT',
    repositoryLicense: 'LICENSE',
    skills: [
      ['engineering/code-review', 'Code Review'],
      ['engineering/codebase-design', 'Codebase Design'],
      ['engineering/diagnosing-bugs', 'Diagnosing Bugs'],
      ['engineering/domain-modeling', 'Domain Modeling'],
      ['engineering/prototype', 'Prototyping'],
      ['engineering/research', 'Technical Research'],
      ['engineering/tdd', 'Test-Driven Development'],
      ['engineering/wizard', 'Engineering Wizard'],
      ['misc/git-guardrails-claude-code', 'Git Guardrails for Claude Code'],
      ['productivity/grilling', 'Grilling'],
      ['productivity/writing-for-agents', 'Writing for Agents'],
    ],
  },
]

const presetFor = (catalog: SourceCatalog, listing: Listing): MarketPreset => {
  const [path, title, options] = listing
  const directory = `${catalog.directory}/${path}`
  return {
    source: catalog.source,
    directory,
    title,
    license: options?.license ?? catalog.license,
    licensePath: options?.licensePath ?? catalog.repositoryLicense ?? `${directory}/LICENSE.txt`,
    summary: skillSummaryFor(catalog.directory, path),
  }
}

export const marketSources = catalogs.map((catalog) => catalog.source)
export const marketPresets = Array.from(
  { length: Math.max(...catalogs.map((catalog) => catalog.skills.length)) },
  (_, index) =>
    catalogs.flatMap((catalog) =>
      catalog.skills.slice(index, index + 1).map((listing) => presetFor(catalog, listing)),
    ),
).flat()

export const presetMatchesEntry = (preset: MarketPreset, entry: SkillCatalogEntry) =>
  entry.source.repository.toLowerCase() === preset.source.repository &&
  entry.source.commit === preset.source.commit &&
  entry.directory === preset.directory &&
  (entry.imported?.licensePath ?? entry.package?.licensePath) === preset.licensePath

export const marketPresetForEntry = (entry: SkillCatalogEntry) =>
  marketPresets.find((preset) => presetMatchesEntry(preset, entry))
