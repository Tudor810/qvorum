// ViewModel of the issue table. The filters live in the address, so Back and a refresh keep them.
import { errorMessage, type IssueFilter, type IssueReport } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { issuesRequest } from '../api/issueManagementApi'
import { parseFilter } from '../utils/issue'

/** `key` says which filters the answer belongs to, so a stale answer is never shown. */
type ListResult = { key: string; issues: IssueReport[]; error: string | null }

export function useManagedIssues() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { status, category } = parseFilter(searchParams)
  const key = `${status}/${category}`
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    let cancelled = false
    issuesRequest({ status, category })
      .then((issues) => {
        if (!cancelled) setResult({ key, issues, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ key, issues: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [key, status, category])

  /** '' means all. */
  function changeFilter(name: keyof IssueFilter, value: string) {
    setSearchParams((params) => {
      if (value) params.set(name, value)
      else params.delete(name)
      return params
    })
  }

  const current = result?.key === key ? result : null
  return {
    issues: current?.issues ?? [],
    loading: !current,
    error: current?.error ?? null,
    status,
    category,
    changeFilter,
  }
}
