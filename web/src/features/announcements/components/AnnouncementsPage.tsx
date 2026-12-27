// View: UC14 – the announcements of the selected association, newest first.
import { formatDate, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { AnnouncementTypeBadge } from '../../notice-board'
import { useManagedAnnouncements } from '../hooks/useManagedAnnouncements'

const t = strings.announcements

export function AnnouncementsPage() {
  const { hasAssociation, announcements, loading, error, deletingId, deleteError, deleted, remove } =
    useManagedAnnouncements()

  if (!hasAssociation) {
    return (
      <section className="stack">
        <h2>{t.title}</h2>
        <p className="text-muted">{t.noAssociation}</p>
      </section>
    )
  }

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.title}</h2>
        <Link to="/admin/announcements/new" className="btn btn-primary">
          {t.add}
        </Link>
      </div>

      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {(error ?? deleteError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? deleteError}
        </p>
      )}
      {deleted && (
        <p className="alert alert-success" role="status">
          {t.deleted(deleted)}
        </p>
      )}
      {!loading && !error && announcements.length === 0 && <p className="text-muted">{t.empty}</p>}

      {announcements.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.name}</th>
                  <th scope="col">{t.type}</th>
                  <th scope="col">{t.publishedAt}</th>
                  <th scope="col" className="num">
                    {t.readCount}
                  </th>
                  <th scope="col">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {announcements.map((a) => (
                  <tr key={a.id}>
                    <th scope="row">
                      <Link to={`/admin/announcements/${a.id}`}>{a.title}</Link>
                    </th>
                    <td>
                      <AnnouncementTypeBadge type={a.type} />
                    </td>
                    <td>{formatDate(a.publishedAt)}</td>
                    <td className="num">{a.readCount}</td>
                    <td>
                      <div className="row">
                        <Link
                          to={`/admin/announcements/${a.id}/edit`}
                          className="btn btn-secondary btn-sm"
                          aria-label={t.editFor(a.title)}
                        >
                          {t.edit}
                        </Link>
                        <ConfirmDelete
                          label={t.deleteFor(a.title)}
                          question={t.confirmDelete}
                          loading={deletingId === a.id}
                          onConfirm={() => remove(a)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
