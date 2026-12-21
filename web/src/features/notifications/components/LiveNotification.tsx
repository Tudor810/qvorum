// View: the banner of a notification that has just arrived.
import { strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useNotifications } from '../hooks/useNotifications'
import { targetPath } from '../utils/notifications'

const t = strings.notifications

export function LiveNotification() {
  const { live, dismissLive, markRead } = useNotifications()
  const target = live && targetPath(live)

  // The region is always on the page: screen readers only announce what changes inside an existing one.
  return (
    <div className="toast-region" role="status" aria-label={t.live}>
      {live && (
        <div className="card stack toast">
          <strong>{live.title}</strong>
          <p className="text-sm">{live.message}</p>
          <div className="row">
            {target && (
              <Link to={target} className="btn btn-primary btn-sm" onClick={() => void markRead(live.id)}>
                {t.open}
              </Link>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={dismissLive}>
              {t.dismiss}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
