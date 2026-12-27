// View: UC4 – the user's notifications, newest first; opening one marks it as read.
import { formatDateTime, strings, type AppNotification } from '@qvorum/shared'
import { Link } from 'react-router'
import { useNotifications } from '../hooks/useNotifications'

const t = strings.notifications

export function NotificationsPage() {
  const { notifications, unreadCount, loading, error, pathOf, markRead, markAllRead } = useNotifications()

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.title}</h2>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void markAllRead()}>
            {t.markAllRead}
          </button>
        )}
      </div>

      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && notifications.length === 0 && <p className="text-muted">{t.empty}</p>}

      {notifications.length > 0 && (
        <ul className="stack list-plain" aria-label={t.title}>
          {notifications.map((n) => (
            <NotificationItem key={n.id} notification={n} target={pathOf(n)} onRead={() => void markRead(n.id)} />
          ))}
        </ul>
      )}
    </section>
  )
}

interface NotificationItemProps {
  notification: AppNotification
  /** The page it opens, or null when there is none. */
  target: string | null
  onRead: () => void
}

function NotificationItem({ notification, target, onRead }: NotificationItemProps) {
  return (
    <li className={`card stack${notification.read ? '' : ' card-unread'}`}>
      <div className="row">
        {!notification.read && <span className="badge badge-brand">{t.unread}</span>}
        <span className="text-sm text-muted">{formatDateTime(notification.createdAt)}</span>
      </div>
      <h3>
        {target ? (
          <Link to={target} onClick={onRead}>
            {notification.title}
          </Link>
        ) : (
          notification.title
        )}
      </h3>
      <p>{notification.message}</p>
      {!target && !notification.read && (
        <div className="row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRead}>
            {t.markRead}
          </button>
        </div>
      )}
    </li>
  )
}
