// View: the votes for each option, the turnout, and whether the minimum turnout was reached.
import { strings, type Vote } from '@qvorum/shared'
import { useVoteResults } from '../hooks/useVoteResults'
import { formatPercent } from '../utils/vote'

const t = strings.votes

export function VoteResultsCard({ vote, open }: { vote: Vote; open: boolean }) {
  const { results, loading, error } = useVoteResults(vote.id)
  const threshold = formatPercent(vote.validationThreshold)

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
      {results && (
        <>
          <ul className="stack list-plain" aria-label={t.results}>
            {results.options.map((option) => (
              <li key={option.id}>
                <div className="row row-between">
                  <span>{option.text}</span>
                  <span className="text-sm text-muted">
                    {t.ballots(option.ballots)} · {formatPercent(option.percent)}
                  </span>
                </div>
                {/* The numbers are in the text above; the bar only repeats them. */}
                <progress className="progress" value={option.percent} max={100} aria-hidden="true" />
              </li>
            ))}
          </ul>
          <p className="text-sm">{t.turnout(results.ballots, results.eligible, formatPercent(results.turnout))}</p>
          <p className="text-sm text-muted">
            {results.thresholdMet
              ? t.thresholdMet(threshold)
              : open
                ? t.thresholdNotMetYet(threshold)
                : t.thresholdNotMet(threshold)}
          </p>
          {(vote.status === 'ACTIVE' || vote.status === 'CLOSED') && (
            <p className="text-sm text-muted">{t.finalAfterApproval}</p>
          )}
        </>
      )}
    </section>
  )
}
