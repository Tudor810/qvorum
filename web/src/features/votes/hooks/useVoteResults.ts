// ViewModel of a vote's results (GET /votes/{id}/results).
import { errorMessage, type VoteResults } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { voteResultsRequest } from '../api/votesApi'

/** `voteId` says which vote the answer belongs to, so a stale answer is never shown. */
type ResultsResult = { voteId: number; results: VoteResults | null; error: string | null }

export function useVoteResults(voteId: number) {
  const [result, setResult] = useState<ResultsResult | null>(null)

  useEffect(() => {
    let cancelled = false
    voteResultsRequest(voteId)
      .then((results) => {
        if (!cancelled) setResult({ voteId, results, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ voteId, results: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [voteId])

  const current = result?.voteId === voteId ? result : null
  return { results: current?.results ?? null, loading: !current, error: current?.error ?? null }
}
