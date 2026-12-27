// ViewModel of the pending requests: loads them and sends the president's decisions.
// Used once, by <ApprovalsProvider>; every other component reads the result with useApprovals().
import { ApiError, errorMessage, strings, type DecisionInput } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { approvalsRequest, decideRequest, type Approval } from '../api/approvalsApi'
import type { ApprovalsContextValue } from '../context/approvalsContext'
import { nameOf } from '../utils/approval'

const t = strings.approvals

export function useApprovalsState(): ApprovalsContextValue {
  // The server does not notify the president about new requests: look again each time they open a page.
  const { key: visit } = useLocation()
  const [attempt, setAttempt] = useState(0)
  /** null: still loading. */
  const [pending, setPending] = useState<Approval[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [decidingId, setDecidingId] = useState<number | null>(null)
  /** Belongs to one visit: opening the page again does not repeat an old message. */
  const [outcome, setOutcome] = useState<{ visit: string; ok: boolean; message: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    approvalsRequest('PENDING')
      .then((latest) => {
        if (cancelled) return
        setPending(latest)
        setError(null)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [visit, attempt])

  async function decide(approval: Approval, input: DecisionInput) {
    setDecidingId(approval.id)
    setOutcome(null)
    let reload = true
    try {
      await decideRequest(approval.id, input)
      setPending((current) => current?.filter((a) => a.id !== approval.id) ?? null)
      const name = nameOf(approval)
      setOutcome({ visit, ok: true, message: input.decision === 'APPROVED' ? t.approved(name) : t.rejected(name) })
    } catch (err) {
      setOutcome({ visit, ok: false, message: errorMessage(err) })
      // 409: already decided; 404: the administrator changed or deleted the invoice. Both are gone from the list.
      reload = err instanceof ApiError && (err.status === 409 || err.status === 404)
    } finally {
      setDecidingId(null)
    }
    if (reload) setAttempt((n) => n + 1)
  }

  return {
    pending: pending ?? [],
    loading: !pending && !error,
    error,
    decidingId,
    outcome: outcome?.visit === visit ? outcome : null,
    decide,
  }
}
