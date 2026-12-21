// View: UC9 – the association's votes: open ones first, then the finished ones.
import { formatDateTime, strings, type Vote } from '@qvorum/shared'
import { Link } from 'react-router'
import { useVotes } from '../hooks/useVotes'
import { VoteStatusBadge } from './VoteStatusBadge'

const t = strings.votes

export function VotesPage() {
  const { open, finished, loading, error } = useVotes()
  const loaded = !loading && !error

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>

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

      {loaded && open.length + finished.length === 0 && <p className="text-muted">{t.empty}</p>}
      {loaded && open.length === 0 && finished.length > 0 && <p className="text-muted">{t.noOpen}</p>}
      {open.length > 0 && <VoteList title={t.open} votes={open} open />}
      {finished.length > 0 && <VoteList title={t.finished} votes={finished} open={false} />}
    </section>
  )
}

function VoteList({ title, votes, open }: { title: string; votes: Vote[]; open: boolean }) {
  return (
    <>
      <h3>{title}</h3>
      <ul className="stack list-plain" aria-label={title}>
        {votes.map((vote) => (
          <li key={vote.id} className="card stack">
            <div className="row">
              <VoteStatusBadge vote={vote} open={open} />
              <span className="text-sm text-muted">
                {open ? t.openUntil : t.endedOn} {formatDateTime(vote.deadline)}
              </span>
            </div>
            <h4>
              <Link to={`/votes/${vote.id}`}>{vote.title}</Link>
            </h4>
            {(open || vote.myOptionId !== null) && (
              <p className="text-sm">{vote.myOptionId === null ? t.notVoted : t.voted}</p>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
