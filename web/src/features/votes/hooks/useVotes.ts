// ViewModel of the votes list, split into open and finished votes.
import { errorMessage, type Vote } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { votesRequest } from '../api/votesApi'
import { isOpen } from '../utils/vote'

type ListResult = { votes: Vote[]; error: string | null }

export function useVotes() {
  const [result, setResult] = useState<ListResult | null>(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    votesRequest()
      .then((votes) => {
        if (!cancelled) setResult({ votes, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ votes: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const votes = result?.votes ?? []
  return {
    open: votes.filter((v) => isOpen(v, now)),
    finished: votes.filter((v) => !isOpen(v, now)),
    loading: !result,
    error: result?.error ?? null,
  }
}
