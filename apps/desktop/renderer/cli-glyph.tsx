import type { ExecutorCli } from './default-executors'

const glyphs: Record<ExecutorCli, string> = {
  agy: 'M2 12 8 3l6 9M5 11l3-2 3 2',
  claude: 'M8 2v12M2.8 5l10.4 6M13.2 5 2.8 11',
  codex: 'M3 4.2 6.8 8 3 11.8M8.4 12h4.8',
}

/** 自绘的区分字形，不使用第三方商标图形。 */
export const CliGlyph = ({ cli, size = 14 }: { cli: ExecutorCli; size?: number }) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={glyphs[cli]} />
  </svg>
)
