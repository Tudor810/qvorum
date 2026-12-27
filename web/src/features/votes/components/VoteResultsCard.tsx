// View: loads the results of a vote and shows them in a card.
import { strings, type Vote } from '@qvorum/shared'
import { useVoteResults } from '../hooks/useVoteResults'
import { VoteResultsSummary } from './VoteResultsSummary'

const t = strings.votes

export function VoteResultsCard({ vote, open }: { vote: Vote; open: boolean }) {
  const { results, loading, error } = useVoteResults(vote.id)

  return (
    <section className="card stack" aria-labelledby="vote-results-title">
      <h3 id="vote-results-title">{open ? t.resultsSoFar : t.results}</h3>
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
      {results && <VoteResultsSummary results={results} vote={vote} open={open} />}
    </section>
  )
}
