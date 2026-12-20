// View: UC3 – one announcement, with "I've read it" for residents who have not confirmed yet.
import { formatDate, strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { useAnnouncement } from '../hooks/useAnnouncement'
import { AnnouncementTypeBadge } from './AnnouncementTypeBadge'

const t = strings.noticeBoard

export function AnnouncementPage() {
  const { id } = useParams()
  // The list's filter (e.g. ?type=PLANNED_WORK) when the user came from the list; none when opened directly.
  const listSearch = (useLocation().state as { listSearch?: string } | null)?.listSearch ?? ''
  const { announcement, loading, error, canConfirm, confirming, confirmError, justConfirmed, confirmRead } =
    useAnnouncement(Number(id))

  return (
    <section className="stack">
      <p>
        <Link to={`/notice-board${listSearch}`}>← {t.backToList}</Link>
      </p>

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

      {announcement && (
        <article className="card stack">
          <div className="row">
            <AnnouncementTypeBadge type={announcement.type} />
            <span className="text-sm text-muted">
              {t.published} {formatDate(announcement.publishedAt)}
            </span>
          </div>
          <h2>{announcement.title}</h2>
          {announcement.eventDate && (
            <p>
              {t.eventDate}: <strong>{formatDate(announcement.eventDate)}</strong>
            </p>
          )}
          {/* pre-line keeps the paragraphs the administrator typed */}
          <p style={{ whiteSpace: 'pre-line' }}>{announcement.content}</p>

          {canConfirm && (
            <div className="stack">
              <div className="row">
                <button type="button" className="btn btn-primary" disabled={confirming} onClick={() => void confirmRead()}>
                  {t.confirmRead}
                </button>
              </div>
              <span className="hint">{t.confirmHint}</span>
            </div>
          )}
          {confirmError && (
            <p className="alert alert-danger" role="alert">
              {confirmError}
            </p>
          )}
          {justConfirmed && (
            <p className="alert alert-success" role="status">
              {t.readConfirmed}
            </p>
          )}
        </article>
      )}
    </section>
  )
}
