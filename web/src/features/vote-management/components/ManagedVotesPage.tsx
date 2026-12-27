// View: UC15 – the votes of the selected association, newest first.
import { formatDateTime, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { VoteStatusBadge } from '../../votes'
import { useManagedVotes } from '../hooks/useManagedVotes'

const t = strings.voteManagement

export function ManagedVotesPage() {
  const { hasAssociation, votes, loading, error } = useManagedVotes()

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
        <Link to="/admin/votes/new" className="btn btn-primary">
          {t.add}
        </Link>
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
      {!loading && !error && votes.length === 0 && <p className="text-muted">{t.empty}</p>}

      {votes.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.name}</th>
                  <th scope="col">{t.status}</th>
                  <th scope="col">{t.deadline}</th>
                </tr>
              </thead>
              <tbody>
                {votes.map(({ vote, open }) => (
                  <tr key={vote.id}>
                    <th scope="row">
                      <Link to={`/admin/votes/${vote.id}`}>{vote.title}</Link>
                    </th>
                    <td>
                      <VoteStatusBadge vote={vote} open={open} />
                    </td>
                    <td>{formatDateTime(vote.deadline)}</td>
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
