// View: UC14 – one announcement as the administrator sees it, with who confirmed reading it and who has not.
import { formatDate, formatDateTime, strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { AnnouncementTypeBadge } from '../../notice-board'
import { useAnnouncementDetails } from '../hooks/useAnnouncementDetails'

const t = strings.announcements

export function AnnouncementDetailsPage() {
  const id = Number(useParams().id)
  const { details, loading, error } = useAnnouncementDetails(id)
  // Set by the form page after saving.
  const message = (useLocation().state as { message?: string } | null)?.message

  return (
    <section className="stack">
      <p>
        <Link to="/admin/announcements">← {t.backToList}</Link>
      </p>
      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}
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

      {details && (
        <>
          <article className="card stack">
            <div className="row">
              <AnnouncementTypeBadge type={details.announcement.type} />
              <span className="text-sm text-muted">
                {t.publishedAt} {formatDate(details.announcement.publishedAt)}
              </span>
            </div>
            <h2>{details.announcement.title}</h2>
            {details.announcement.eventDate && (
              <p>
                {strings.noticeBoard.eventDate}: <strong>{formatDate(details.announcement.eventDate)}</strong>
              </p>
            )}
            <p className="pre-line">{details.announcement.content}</p>
            <div className="row">
              <Link to={`/admin/announcements/${id}/edit`} className="btn btn-secondary btn-sm">
                {t.edit}
              </Link>
            </div>
          </article>

          <div className="card stack">
            <h3>{t.readsTitle}</h3>
            <p>{t.readsCount(details.reads.reads.length, details.reads.totalResidents)}</p>

            <h4 id="not-confirmed">{t.notConfirmed}</h4>
            {details.missing.length === 0 ? (
              <p className="text-muted">{t.everybodyConfirmed}</p>
            ) : (
              <ul className="list-plain" aria-labelledby="not-confirmed">
                {details.missing.map((r) => (
                  <li key={r.userId}>{t.resident(r.name, r.apartmentNumber)}</li>
                ))}
              </ul>
            )}

            <h4 id="confirmed">{t.confirmed}</h4>
            {details.reads.reads.length === 0 ? (
              <p className="text-muted">{t.nobodyConfirmed}</p>
            ) : (
              <ul className="list-plain" aria-labelledby="confirmed">
                {details.reads.reads.map((r) => (
                  <li key={r.userId}>
                    {t.resident(r.name, r.apartmentNumber)}{' '}
                    <span className="text-sm text-muted">({formatDateTime(r.readAt)})</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
