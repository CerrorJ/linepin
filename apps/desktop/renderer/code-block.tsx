import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { fenceLanguage, highlight, type HighlightNode } from './highlight'
import { Icon } from './icon'
import { useI18n } from './preferences'

/** 代码块：语言标签、复制按钮与语法着色。着色只影响颜色，复制的始终是原文。 */
export const CodeBlock = ({ text, language }: { text: string; language: string }) => {
  const name = fenceLanguage(language)
  const nodes = useMemo(() => highlight(text, name), [text, name])
  return (
    <figure className="code-block">
      <figcaption>
        <span>{name}</span>
        <CopyButton text={text} />
      </figcaption>
      <pre tabIndex={0}>
        <code>{nodes ? highlighted(nodes) : text}</code>
      </pre>
    </figure>
  )
}

const highlighted = (nodes: HighlightNode[]): ReactNode =>
  nodes.map((node, index) =>
    node.type === 'text' ? (
      node.value
    ) : (
      <span key={index} className={classNames(node.properties?.className)}>
        {highlighted(node.children ?? [])}
      </span>
    ),
  )

const classNames = (value: unknown) => (Array.isArray(value) ? value.join(' ') : undefined)

const CopyButton = ({ text }: { text: string }) => {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])
  const label = t(copied ? '已复制' : '复制代码')
  return (
    <button
      type="button"
      className="icon-button"
      data-size="sm"
      aria-label={label}
      title={label}
      onClick={() => void copyText(text).then(setCopied)}
    >
      <Icon name={copied ? 'check' : 'copy'} />
    </button>
  )
}

/** 剪贴板被系统占用时如实保持“未复制”，不显示成功。 */
const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
