// View: UC9 – one vote: choose an option, or see the apartment's vote and the results.
import { formatDateTime, strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { useVote } from '../hooks/useVote'
import { BallotForm } from './BallotForm'
import { VoteResultsCard } from './VoteResultsCard'
import { VoteStatusBadge } from './VoteStatusBadge'

const t = strings.votes

export function VotePage() {
  const { id } = useParams()
  // A new page state per vote: the chosen option must not carry over to another one.
  return <VoteDetails key={id} id={Number(id)} />
}

function VoteDetails({ id }: { id: number }) {
  const page = useVote(id)
  const { vote, open } = page
  const myOption = vote?.options.find((o) => o.id === vote.myOptionId)

  return (
    <section className="stack">
      <p>
        <Link to="/votes">← {t.backToList}</Link>
      </p>
      {page.loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {page.error && (
        <p className="alert alert-danger" role="alert">
          {page.error}
        </p>
      )}

      {vote && (
        <>
          <h2>{vote.title}</h2>
          <div className="row">
            <VoteStatusBadge vote={vote} open={open} />
            <span className="text-sm text-muted">
              {open ? t.openUntil : t.endedOn} {formatDateTime(vote.deadline)}
            </span>
          </div>
          <p className="pre-line">{vote.description}</p>

          {page.justVoted && (
            <p className="alert alert-success" role="status">
              {t.saved}
            </p>
          )}
          {page.sendError && (
            <p className="alert alert-danger" role="alert">
              {page.sendError}
            </p>
          )}

          {page.canVote && (
            <BallotForm
              vote={vote}
              optionId={page.optionId}
              optionError={page.optionError}
              sending={page.sending}
              onChoose={page.choose}
              onSubmit={() => void page.submit()}
            />
          )}
          {myOption && (
            <p>
              {t.myVote}: <strong>{myOption.text}</strong>
            </p>
          )}
          {page.mayVote && !open && !myOption && <p className="text-muted">{t.didNotVote}</p>}
          {!page.mayVote && open && <p className="alert alert-info">{t.residentsOnly}</p>}
          {page.showResults && <VoteResultsCard vote={vote} open={open} />}
        </>
      )}
    </section>
  )
}
