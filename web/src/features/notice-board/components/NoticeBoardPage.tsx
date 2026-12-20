// View: UC3 – the notice board. Newest first; unread announcements are marked "New".
import { formatDate, strings } from '@qvorum/shared'
import { Link, useLocation } from 'react-router'
import { useAnnouncements } from '../hooks/useAnnouncements'
import { excerpt } from '../utils/text'
import { AnnouncementTypeBadge } from './AnnouncementTypeBadge'
import { TypeFilter } from './TypeFilter'

const t = strings.noticeBoard

export function NoticeBoardPage() {
  const { announcements, type, loading, error, changeType } = useAnnouncements()
  const { search } = useLocation()

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <TypeFilter value={type} onChange={changeType} />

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
      {!loading && !error && announcements.length === 0 && <p className="text-muted">{t.empty}</p>}

      {!loading && !error && announcements.length > 0 && (
        <ul className="stack list-plain" aria-label={t.title}>
          {announcements.map((a) => (
            <li key={a.id} className="card stack">
              <div className="row">
                <AnnouncementTypeBadge type={a.type} />
                {!a.read && <span className="badge badge-danger">{t.unread}</span>}
                <span className="text-sm text-muted">{formatDate(a.publishedAt)}</span>
              </div>
              <h3>
                {/* state: the details page's Back link returns to this list with the same filter */}
                <Link to={`/notice-board/${a.id}`} state={{ listSearch: search }}>
                  {a.title}
                </Link>
              </h3>
              <p className="text-sm text-muted">{excerpt(a.content)}</p>
              {a.eventDate && (
                <p className="text-sm">
                  {t.eventDate}: <strong>{formatDate(a.eventDate)}</strong>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
