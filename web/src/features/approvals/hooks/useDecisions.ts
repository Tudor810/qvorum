// ViewModel of the past decisions, newest first.
import { errorMessage } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { approvalsRequest, type Approval } from '../api/approvalsApi'
import { byDecision } from '../utils/approval'

export function useDecisions() {
  /** null: still loading. */
  const [result, setResult] = useState<{ decisions: Approval[]; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    approvalsRequest('APPROVED', 'REJECTED')
      .then((decisions) => {
        if (!cancelled) setResult({ decisions: decisions.sort(byDecision), error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ decisions: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { decisions: result?.decisions ?? [], loading: !result, error: result?.error ?? null }
}
