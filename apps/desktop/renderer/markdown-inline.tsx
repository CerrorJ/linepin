import { Fragment, type ReactNode } from 'react'
import type { Token, Tokens } from 'marked'
import { desktop } from './desktop-api'
import { useI18n } from './preferences'

/** 行内 token。本窗口禁止导航；网址交给宿主确认后在系统浏览器中打开。 */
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

/** 只有网址可以打开，且由宿主显示完整地址后确认；文件路径等其他链接仍只显示文字。 */
const LinkText = ({ token }: { token: Tokens.Link }) => {
  const { language } = useI18n()
  if (!/^https?:\/\//i.test(token.href))
    return (
      <span className="markdown-reference" title={token.href}>
        {inlineTokens(token.tokens)}
      </span>
    )
  return (
    <a
      className="markdown-link"
      href={token.href}
      title={token.href}
      onClick={(event) => {
        event.preventDefault()
        void desktop()
          .openLink({ url: token.href, language })
          .catch(() => undefined)
      }}
    >
      {inlineTokens(token.tokens)}
    </a>
  )
}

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
