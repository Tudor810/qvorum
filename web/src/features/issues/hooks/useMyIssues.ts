// ViewModel of "My issues": the resident's reports, newest first.
import { errorMessage, type IssueReport } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { myIssuesRequest } from '../api/issuesApi'

type ListResult = { issues: IssueReport[]; error: string | null }

export function useMyIssues() {
  // null while loading: the effect only sets state when the answer arrives.
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    let cancelled = false
    myIssuesRequest()
      .then((issues) => {
        if (!cancelled) setResult({ issues, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ issues: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { issues: result?.issues ?? [], loading: !result, error: result?.error ?? null }
}
