import type { ElectronApplication } from 'playwright'

export type SearchReplies = Record<
  string,
  { skills: { repository: string; name: string; installs: number }[]; omitted: number } | 'fail'
>

/** 受控的公开目录回复，空关键词对应热门榜；窗口用例不依赖实时内容，未列出的关键词没有结果。 */
export const stubSkillSearch = (application: ElectronApplication, replies: SearchReplies) =>
  application.evaluate(({ ipcMain }, stubbed) => {
    ipcMain.removeHandler('workflow:searchSkills')
    ipcMain.handle('workflow:searchSkills', (_event, input: { query?: string }) => {
      const reply = stubbed[input.query ?? ''] ?? { skills: [], omitted: 0 }
      if (reply === 'fail') throw new Error('SKILL_DOWNLOAD_NETWORK_FAILED')
      return reply
    })
  }, replies)

/** 定位失败时不登记来源；用于核对原因显示在对应技能旁边。 */
export const stubSkillLocate = (application: ElectronApplication, code: string) =>
  application.evaluate(({ ipcMain }, message) => {
    ipcMain.removeHandler('workflow:locateSkill')
    ipcMain.handle('workflow:locateSkill', () => {
      throw new Error(message)
    })
  }, code)
