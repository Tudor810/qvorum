// UC4 – rules about notifications, the same in both apps.
import type { AppNotification } from '../types'

/** One list without duplicates, newest first. `latest` wins when both have the same notification. */
export function mergeNotifications(current: AppNotification[], latest: AppNotification[]): AppNotification[] {
  const byId = new Map([...current, ...latest].map((n) => [n.id, n]))
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
