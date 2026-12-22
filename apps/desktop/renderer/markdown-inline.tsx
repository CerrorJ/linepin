import { Fragment, type ReactNode } from 'react'
import type { Token, Tokens } from 'marked'

/** 行内 token。链接只显示文字和地址提示：本窗口禁止导航，也不替用户打开外部地址。 */
export const inlineTokens = (tokens: Token[] | undefined): ReactNode =>
  tokens?.map((token, index) => <Fragment key={index}>{inlineToken(token)}</Fragment>)

const inlineToken = (token: Token): ReactNode => {
  const render = inlines[token.type]
  return render ? render(token) : decodeEntities(token.raw)
}

const nested = (token: Token) => inlineTokens((token as Tokens.Strong).tokens)

const inlines: Record<string, (token: Token) => ReactNode> = {
  strong: (token) => <strong>{nested(token)}</strong>,
  em: (token) => <em>{nested(token)}</em>,
  del: (token) => <del>{nested(token)}</del>,
  br: () => <br />,
  codespan: (token) => <code>{(token as Tokens.Codespan).text}</code>,
  escape: (token) => (token as Tokens.Escape).text,
  html: (token) => token.raw,
  text: (token) => {
    const text = token as Tokens.Text
    return text.tokens ? inlineTokens(text.tokens) : decodeEntities(text.text)
  },
  link: (token) => <LinkText token={token as Tokens.Link} />,
  image: (token) => {
    const image = token as Tokens.Image
    return (
      <span className="markdown-link" title={image.href}>
        {image.text || image.href}
      </span>
    )
  },
}

const LinkText = ({ token }: { token: Tokens.Link }) => (
  <span className="markdown-link" title={token.href}>
    {inlineTokens(token.tokens)}
  </span>
)

const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  nbsp: '\u00a0',
}

/** 只还原 Markdown 常见的转义实体；结果仍作为 React 文本节点输出，不会变成标签。 */
const decodeEntities = (text: string) =>
  text.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (match, name: string) => entities[name] ?? match)
