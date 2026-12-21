// ViewModel of one issue report: its status, the assigned company and the status history.
import { ApiError, errorMessage, strings, type IssueReport } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { issueRequest } from '../api/issuesApi'

/** The answer for one id; `id` says which issue it belongs to, so a stale answer is never shown. */
type DetailsResult = { id: number; issue: IssueReport | null; error: string | null }

/** visit: changes on every navigation, so opening the same issue again shows its latest status. */
export function useIssue(id: number, visit: string) {
  const [result, setResult] = useState<DetailsResult | null>(null)

  useEffect(() => {
    let cancelled = false
    // An address like /issues/abc cannot exist: no need to ask the server.
    const request =
      Number.isInteger(id) && id > 0 ? issueRequest(id) : Promise.reject(new ApiError(404, undefined))
    request
      .then((issue) => {
        if (!cancelled) setResult({ id, issue, error: null })
      })
      .catch((err) => {
        if (cancelled) return
        const message = err instanceof ApiError && err.status === 404 ? strings.issues.notFound : errorMessage(err)
        setResult({ id, issue: null, error: message })
      })
    return () => {
      cancelled = true
    }
  }, [id, visit])

  // Object.is, not ===: for /issues/abc the id is NaN, and NaN === NaN is false.
  const current = result && Object.is(result.id, id) ? result : null
  return { issue: current?.issue ?? null, loading: !current, error: current?.error ?? null }
}
