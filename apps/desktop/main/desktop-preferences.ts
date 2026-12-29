import { join } from 'node:path'
import {
  desktopPreferencesSchema,
  type DesktopPreferences,
} from '../../../packages/system-bridge/desktop-contract'
import { readSmallJson, replaceJson } from './atomic-json'

/** 执行可能持续很久，睡眠会中断它；只在有执行时生效，因此默认开启。 */
const defaults: DesktopPreferences = { keepAwake: true, checkUpdates: true }

export class DesktopPreferenceStore {
  private readonly path: string

  constructor(userData: string) {
    this.path = join(userData, 'desktop-preferences.json')
  }

  /** 读不出来时按默认值运行，不能因为一项偏好损坏而影响执行。 */
  read(): DesktopPreferences {
    try {
      const saved = readSmallJson(this.path)
      return saved === undefined ? { ...defaults } : desktopPreferencesSchema.parse(saved)
    } catch {
      return { ...defaults }
    }
  }

  save(patch: Partial<DesktopPreferences>): void {
    try {
      replaceJson(this.path, desktopPreferencesSchema.parse({ ...this.read(), ...patch }))
    } catch {
      throw new Error('DESKTOP_PREFERENCES_UNAVAILABLE')
    }
  }
}
