import { Fragment, memo, useMemo, type ReactNode } from 'react'
import { marked, type Token, type Tokens } from 'marked'
import { CodeBlock } from './code-block'
import { inlineTokens } from './markdown-inline'
import { useI18n } from './preferences'
import './markdown.css'

/**
 * 把执行者的 Markdown 原文转成 React 元素。只使用解析出的 token：
 * 原文里的 HTML 按文字显示，不经过 innerHTML；图片不发起网络请求，网址点击后由宿主确认再打开。
 */
export const Markdown = memo(({ text }: { text: string }) => {
  const tokens = useMemo(() => readTokens(text), [text])
  if (!tokens) return <p className="preserve-text">{text}</p>
  return <div className="markdown">{blockTokens(tokens)}</div>
})
Markdown.displayName = 'Markdown'

/** 解析失败时退回原文，不能因为一段异常 Markdown 丢掉整条回复。 */
const readTokens = (text: string): Token[] | undefined => {
  try {
    return marked.lexer(text, { gfm: true, breaks: true })
  } catch {
    return undefined
  }
}

const blockTokens = (tokens: Token[]): ReactNode =>
  tokens.map((token, index) => <Fragment key={index}>{blockToken(token)}</Fragment>)

const blockToken = (token: Token): ReactNode => {
  const render = blocks[token.type]
  return render ? render(token) : inlineTokens([token])
}

const Heading = ({ token }: { token: Tokens.Heading }) => (
  // 对话标题占 h1，回复内标题从 h3 起，保持读屏层级连续。
  <div className="markdown-heading" role="heading" aria-level={headingLevel(token.depth)}>
    {inlineTokens(token.tokens)}
  </div>
)

const headingLevel = (depth: number) => Math.min(depth + 2, 6)

const List = ({ token }: { token: Tokens.List }) => {
  const items = token.items.map((item, index) => (
    <li key={index} className={item.task ? 'markdown-task' : undefined}>
      {item.task && <TaskMark checked={Boolean(item.checked)} />}
      <div>{blockTokens(item.tokens.filter((child) => child.type !== 'checkbox'))}</div>
    </li>
  ))
  if (!token.ordered) return <ul>{items}</ul>
  return <ol start={Number(token.start) || 1}>{items}</ol>
}

const TaskMark = ({ checked }: { checked: boolean }) => {
  const { t } = useI18n()
  return (
    <span
      className="markdown-check"
      data-checked={checked}
      role="img"
      aria-label={t(checked ? '已勾选' : '未勾选')}
    />
  )
}

const Table = ({ token }: { token: Tokens.Table }) => (
  <div className="markdown-table" tabIndex={0}>
    <table>
      <thead>
        <tr>
          {token.header.map((cell, index) => (
            <th key={index} data-align={cell.align ?? undefined}>
              {inlineTokens(cell.tokens)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {token.rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, column) => (
              <td key={column} data-align={cell.align ?? undefined}>
                {inlineTokens(cell.tokens)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
)

const blocks: Record<string, (token: Token) => ReactNode> = {
  space: () => null,
  def: () => null,
  hr: () => <hr />,
  heading: (token) => <Heading token={token as Tokens.Heading} />,
  paragraph: (token) => <p>{inlineTokens((token as Tokens.Paragraph).tokens)}</p>,
  blockquote: (token) => (
    <blockquote>{blockTokens((token as Tokens.Blockquote).tokens)}</blockquote>
  ),
  list: (token) => <List token={token as Tokens.List} />,
  table: (token) => <Table token={token as Tokens.Table} />,
  code: (token) => {
    const code = token as Tokens.Code
    return <CodeBlock text={code.text} language={code.lang ?? ''} />
  },
  html: (token) => <p className="preserve-text">{token.raw.trimEnd()}</p>,
}
