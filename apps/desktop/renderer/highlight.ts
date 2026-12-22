import { common, createLowlight } from 'lowlight'

export interface HighlightNode {
  type: string
  value?: string
  properties?: { className?: unknown }
  children?: HighlightNode[]
}

const lowlight = createLowlight(common)

/** 过长的代码不着色：高亮在界面线程同步执行，超大片段会卡住滚动和输入。 */
const highlightLimit = 20000

/** 返回语法树；语言未知或过长时返回 undefined，由调用方按纯文本显示，不猜测语言。 */
export const highlight = (text: string, language: string): HighlightNode[] | undefined => {
  if (!language || text.length > highlightLimit || !lowlight.registered(language)) return undefined
  return lowlight.highlight(language, text).children as HighlightNode[]
}

/** 代码围栏的语言可能带有附加说明（如 ```ts title=x），只取第一个词。 */
export const fenceLanguage = (info: string) => info.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
