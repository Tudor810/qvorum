// ViewModel of one vote for the administrator: loads it and closes it (POST /votes/{id}/close).
import { ApiError, errorMessage, strings, type Vote } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { isOpen } from '../../votes'
import { closeVoteRequest, votesRequest } from '../api/voteManagementApi'

/** The contract has no "one vote" endpoint: the vote comes from the list. */
async function findVote(id: number): Promise<Vote | null> {
  return (await votesRequest()).find((v) => v.id === id) ?? null
}

export function useManagedVote(id: number) {
  /** null: still loading. */
  const [result, setResult] = useState<{ vote: Vote | null; error: string | null } | null>(null)
  const [now] = useState(() => Date.now())
  const [closing, setClosing] = useState(false)
  const [closeError, setCloseError] = useState<string | null>(null)
  const [justClosed, setJustClosed] = useState(false)

  useEffect(() => {
    let cancelled = false
    findVote(id)
      .then((vote) => {
        if (!cancelled) setResult({ vote, error: vote ? null : strings.voteManagement.notFound })
      })
      .catch((err) => {
        if (!cancelled) setResult({ vote: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const vote = result?.vote ?? null

  async function close() {
    setClosing(true)
    setCloseError(null)
    try {
      setResult({ vote: await closeVoteRequest(id), error: null })
      setJustClosed(true)
    } catch (err) {
      setCloseError(errorMessage(err))
      // 409: already closed, e.g. in another tab. Show the vote as it is now.
      if (err instanceof ApiError && err.status === 409) {
        const latest = await findVote(id).catch(() => null)
        if (latest) setResult({ vote: latest, error: null })
      }
    } finally {
      setClosing(false)
    }
  }

  return {
    vote,
    loading: !result,
    error: result?.error ?? null,
    /** Residents can still vote. */
    open: !!vote && isOpen(vote, now),
    /** Also after the deadline: a vote stays ACTIVE until the administrator closes it. */
    canClose: vote?.status === 'ACTIVE',
    closing,
    closeError,
    justClosed,
    close,
  }
}
