// ViewModel of one vote: loads it, sends the apartment's ballot, and decides what the page shows.
import { ApiError, errorMessage, ROLES, strings, type Vote } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth'
import { castBallotRequest, votesRequest } from '../api/votesApi'
import { isOpen } from '../utils/vote'

/** `id` says which vote the answer belongs to, so a stale answer is never shown. */
type VoteResult = { id: number; vote: Vote | null; error: string | null }

/** The contract has no "one vote" endpoint: the vote comes from the list. */
async function findVote(id: number): Promise<Vote | null> {
  return (await votesRequest()).find((v) => v.id === id) ?? null
}

export function useVote(id: number) {
  const { user } = useAuth()
  const [result, setResult] = useState<VoteResult | null>(null)
  const [now] = useState(() => Date.now())
  const [optionId, setOptionId] = useState<number | null>(null)
  const [optionError, setOptionError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [justVoted, setJustVoted] = useState(false)

  useEffect(() => {
    let cancelled = false
    findVote(id)
      .then((vote) => {
        if (!cancelled) setResult({ id, vote, error: vote ? null : strings.votes.notFound })
      })
      .catch((err) => {
        if (!cancelled) setResult({ id, vote: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  // Object.is, not ===: a bad id in the address is NaN, which never equals itself.
  const current = result && Object.is(result.id, id) ? result : null
  const vote = current?.vote ?? null
  const open = !!vote && isOpen(vote, now)
  const voted = !!vote && vote.myOptionId !== null
  const mayVote = !!user?.roles.includes(ROLES.RESIDENT) && user.apartmentId !== null

  function choose(option: number) {
    setOptionId(option)
    setOptionError(null)
  }

  async function submit() {
    if (!vote) return
    if (optionId === null) {
      setOptionError(strings.votes.optionRequired)
      return
    }
    setSending(true)
    setSendError(null)
    try {
      setResult({ id, vote: await castBallotRequest(vote.id, optionId), error: null })
      setJustVoted(true)
    } catch (err) {
      setSendError(errorMessage(err))
      // 409: closed meanwhile, or voted from another device. Show the vote as it is now.
      if (err instanceof ApiError && err.status === 409) {
        const latest = await findVote(vote.id).catch(() => null)
        if (latest) setResult({ id, vote: latest, error: null })
      }
    } finally {
      setSending(false)
    }
  }

  return {
    vote,
    loading: !current,
    error: current?.error ?? null,
    open,
    mayVote,
    canVote: open && mayVote && !voted,
    /** Residents see the results only after voting, so the others' votes do not influence them. */
    showResults: !!vote && (!open || voted || !mayVote),
    optionId,
    optionError,
    sending,
    sendError,
    justVoted,
    choose,
    submit,
  }
}
