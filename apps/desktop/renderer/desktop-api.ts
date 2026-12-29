import type { DesktopBridge, MenuAction } from '../../../packages/system-bridge/desktop-contract'
import type { WorkflowBridge } from '../../../packages/kernel-client/bridge-contract'

declare global {
  interface Window {
    weftpilot?: {
      platform: string
      diagnostics(): Promise<unknown>
      exportDiagnostics(input: { ticket: string; language: 'zh-CN' | 'en' }): Promise<unknown>
      appearance(input: {
        language: 'zh-CN' | 'en'
        theme: 'system' | 'light' | 'dark'
      }): Promise<void>
      workflow: WorkflowBridge
      notifications: {
        status(): Promise<unknown>
        save(input: unknown): Promise<unknown>
        test(): Promise<unknown>
      }
      onOpenTask(listener: (id: string) => void): () => void
      onMenu(listener: (action: MenuAction) => void): () => void
      desktop: DesktopBridge
    }
  }
}

export const workflow = (): WorkflowBridge => {
  if (!window.weftpilot) throw new Error('桌面桥接不可用，请从拾线应用打开')
  return window.weftpilot.workflow
}

export const desktop = (): DesktopBridge => {
  if (!window.weftpilot) throw new Error('桌面桥接不可用，请从拾线应用打开')
  return window.weftpilot.desktop
}
