import { ROLES, type AppNotification, type Role } from '@qvorum/shared'

/** The page of the item a notification is about, or null when it has none in this user's part of the app. */
export function targetPath({ type, referenceId }: AppNotification, roles: Role[]): string | null {
  // The administrator's own pages. The president's decisions have none.
  if (roles.includes(ROLES.ADMINISTRATOR)) {
    if (type === 'DEADLINE') return referenceId === null ? '/admin/calendar' : `/admin/calendar/${referenceId}/edit`
    if (type !== 'ISSUE_UPDATE') return null
    return referenceId === null ? '/admin/issues' : `/admin/issues/${referenceId}`
  }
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

// Used by the mobile app too, so it lives in shared/src/rules/notifications.ts.
export { mergeNotifications } from '@qvorum/shared'
