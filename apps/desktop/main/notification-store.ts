import { join } from 'node:path'
import { readSmallJson, replaceJson } from './atomic-json'
import {
  defaultNotificationPreferences,
  notificationPreferencesSchema,
  type NotificationPreferences,
  type NotificationUpdate,
} from '../../../packages/system-bridge/notification-contract'

/** 仅保存本机界面偏好。单实例主进程同步CAS/同目录替换，不含业务对象、路径或凭据。 */
export class NotificationStore {
  private readonly path: string

  constructor(userData: string) {
    this.path = join(userData, 'notification-preferences.json')
  }

  read(): NotificationPreferences {
    try {
      const saved = readSmallJson(this.path)
      return saved === undefined
        ? { ...defaultNotificationPreferences }
        : notificationPreferencesSchema.parse(saved)
    } catch {
      throw new Error('NOTIFICATION_PREFERENCES_UNAVAILABLE')
    }
  }

  save(input: NotificationUpdate): NotificationPreferences {
    const current = this.read()
    if (input.expectedVersion !== current.version)
      throw new Error('NOTIFICATION_PREFERENCES_CONFLICT')
    const { expectedVersion, ...options } = input
    const next = notificationPreferencesSchema.parse({ ...options, version: expectedVersion + 1 })
    this.replace(next)
    return next
  }

  private replace(value: NotificationPreferences): void {
    try {
      replaceJson(this.path, value)
    } catch {
      throw new Error('NOTIFICATION_PREFERENCES_UNAVAILABLE')
    }
  }
}
