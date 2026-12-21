import type { AppNotification } from '@qvorum/shared'

/** The page of the item a notification is about, or null when it has none in the resident's app. */
export function targetPath({ type, referenceId }: AppNotification): string | null {
  switch (type) {
    // The address of a bill has its month, and referenceId is the bill's id: open the list instead.
    case 'DUE_DATE':
      return '/bills'
    case 'NEW_VOTE':
      return referenceId === null ? '/votes' : `/votes/${referenceId}`
    case 'NEW_ANNOUNCEMENT':
      return referenceId === null ? '/notice-board' : `/notice-board/${referenceId}`
    case 'ISSUE_UPDATE':
      return referenceId === null ? '/issues' : `/issues/${referenceId}`
    default:
      return null
  }
}

/** One list without duplicates, newest first. `latest` wins when both have the same notification. */
export function mergeNotifications(current: AppNotification[], latest: AppNotification[]): AppNotification[] {
  const byId = new Map([...current, ...latest].map((n) => [n.id, n]))
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
