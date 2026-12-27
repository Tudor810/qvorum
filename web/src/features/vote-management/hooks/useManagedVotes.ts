// ViewModel of the administrator's votes table: the votes of the selected association, newest first.
import { errorMessage, type Vote } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAssociations } from '../../associations'
import { isOpen } from '../../votes'
import { votesRequest } from '../api/voteManagementApi'

export function useManagedVotes() {
  const { selected } = useAssociations()
  const associationId = selected?.id
  /** null: still loading. */
  const [result, setResult] = useState<{ votes: Vote[]; error: string | null } | null>(null)
  const [now] = useState(() => Date.now())

  useEffect(() => {
    if (associationId === undefined) return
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
  }, [associationId])

  return {
    hasAssociation: selected !== null,
    votes: (result?.votes ?? []).map((vote) => ({ vote, open: isOpen(vote, now) })),
    loading: selected !== null && !result,
    error: result?.error ?? null,
  }
}
