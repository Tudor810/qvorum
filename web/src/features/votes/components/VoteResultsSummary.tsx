// View: the votes for each option, the turnout, and whether the minimum turnout was reached.
import { strings, type Vote, type VoteResults } from '@qvorum/shared'
import { formatPercent } from '../utils/vote'

const t = strings.votes

interface VoteResultsSummaryProps {
  results: VoteResults
  vote: Pick<Vote, 'validationThreshold'>
  /** Still open for ballots. */
  open: boolean
}

export function VoteResultsSummary({ results, vote, open }: VoteResultsSummaryProps) {
  const threshold = formatPercent(vote.validationThreshold)

  return (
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
      {(results.status === 'ACTIVE' || results.status === 'CLOSED') && (
        <p className="text-sm text-muted">{t.finalAfterApproval}</p>
      )}
    </>
  )
}
