// View: UC13 – the residents and the president of the selected association.
import { strings } from '@qvorum/shared'
import { Link, useLocation } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { useUsers } from '../hooks/useUsers'
import { fullName } from '../utils/user'

const t = strings.users

export function UsersPage() {
  const { hasAssociation, users, apartments, loading, error, deletingId, deleteError, deleted, remove } = useUsers()
  // Set by the form page after saving.
  const message = (useLocation().state as { message?: string } | null)?.message
  const done = deleted ? t.deleted(deleted) : deleteError ? null : message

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
        <Link to="/admin/users/new" className="btn btn-primary">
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
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}
      {!loading && !error && users.length === 0 && <p className="text-muted">{t.empty}</p>}

      {users.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.name}</th>
                  <th scope="col">{t.role}</th>
                  <th scope="col">{t.apartment}</th>
                  <th scope="col">{strings.profile.email}</th>
                  <th scope="col">{strings.profile.phone}</th>
                  <th scope="col">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const name = fullName(user)
                  return (
                    <tr key={user.id}>
                      <th scope="row">{name}</th>
                      <td>{user.roles.map((role) => t.roles[role]).join(', ')}</td>
                      <td>{apartments.find((a) => a.id === user.apartmentId)?.number ?? '–'}</td>
                      <td>{user.email}</td>
                      <td>{user.phone ?? '–'}</td>
                      <td>
                        <div className="row">
                          <Link
                            to={`/admin/users/${user.id}/edit`}
                            className="btn btn-secondary btn-sm"
                            aria-label={t.editTitle(name)}
                          >
                            {t.edit}
                          </Link>
                          <ConfirmDelete
                            label={t.deleteFor(name)}
                            question={t.confirmDelete(name)}
                            loading={deletingId === user.id}
                            onConfirm={() => remove(user)}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}