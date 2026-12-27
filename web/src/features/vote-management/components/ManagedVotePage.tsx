// View: UC15 – one vote as the administrator sees it: the results so far, and closing it.
import { formatDateTime, strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { VoteResultsCard, VoteStatusBadge } from '../../votes'
import { useManagedVote } from '../hooks/useManagedVote'
import { CloseVote } from './CloseVote'

const t = strings.voteManagement

export function ManagedVotePage() {
  const { vote, loading, error, open, canClose, closing, closeError, justClosed, close } = useManagedVote(
    Number(useParams().id),
  )
  // Set by the form page after creating the vote.
  const created = (useLocation().state as { message?: string } | null)?.message
  const message = justClosed ? t.closed : closeError ? null : created

  return (
    <section className="stack">
      <p>
        <Link to="/admin/votes">← {t.backToList}</Link>
      </p>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {(error ?? closeError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? closeError}
        </p>
      )}
      {message && (
        <p className="alert alert-success" role="status">
          {message}
        </p>
      )}

      {vote && (
        <>
          <h2>{vote.title}</h2>
          <div className="row">
            <VoteStatusBadge vote={vote} open={open} />
            <span className="text-sm text-muted">
              {t.deadline}: {formatDateTime(vote.deadline)}
            </span>
          </div>
          <p className="pre-line">{vote.description}</p>
          {/* key: after closing, the results are read again, because they are final now. */}
          <VoteResultsCard key={vote.status} vote={vote} open={open} />
          {canClose && <CloseVote deadline={open ? vote.deadline : null} loading={closing} onConfirm={close} />}
        </>
      )}
    </section>
  )
}
