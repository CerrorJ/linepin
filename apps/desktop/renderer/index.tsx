// 基础样式先于组件样式加载：组件只写自己的布局，不必提高优先级去覆盖全局规则。
import './theme.css'
import './styles.css'
import './controls.css'
import './native-controls.css'
import './shell.css'
import './sidebar.css'
import './conversation.css'
import './execution-rail.css'
import './new-conversation.css'
import { createRoot } from 'react-dom/client'
import { App } from './app'

const root = document.getElementById('root')
if (!root) throw new Error('缺少应用根节点')
document.documentElement.dataset.platform = window.weftpilot?.platform ?? ''
createRoot(root).render(<App />)
