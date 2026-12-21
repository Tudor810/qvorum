import { strings } from '@qvorum/shared'
import { useNotifications } from '../hooks/useNotifications'

/** The number of unread notifications, next to the menu entry; nothing when there are none. */
export function UnreadBadge() {
  const { unreadCount } = useNotifications()
  if (unreadCount === 0) return null
  return (
    <span className="badge badge-danger" aria-label={strings.notifications.unreadCount(unreadCount)}>
      {unreadCount}
    </span>
  )
}
