// ViewModel of one issue for the administrator: assigns a company and moves the status forward.
import { ApiError, errorMessage, strings, type IssueReport, type ServiceCompany } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import {
  assignCompanyRequest,
  changeStatusRequest,
  companiesRequest,
  issueRequest,
} from '../api/issueManagementApi'
import { nextStatus } from '../utils/issue'

const t = strings.issueManagement

interface LoadResult {
  issue: IssueReport | null
  companies: ServiceCompany[]
  error: string | null
}

export function useManagedIssue(id: number) {
  /** null: still loading. */
  const [result, setResult] = useState<LoadResult | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  /** What was just done. */
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // An address like /admin/issues/abc cannot exist: no need to ask the server.
    const request = Number.isInteger(id)
      ? Promise.all([issueRequest(id), companiesRequest()])
      : Promise.reject(new ApiError(404, undefined))
    request
      .then(([issue, companies]) => {
        if (!cancelled) setResult({ issue, companies, error: null })
      })
      .catch((err) => {
        const error = err instanceof ApiError && err.status === 404 ? t.notFound : errorMessage(err)
        if (!cancelled) setResult({ issue: null, companies: [], error })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const issue = result?.issue ?? null
  const setIssue = (updated: IssueReport) => setResult((r) => r && { ...r, issue: updated })

  /** Resolves to true when the change was saved. */
  async function save(request: Promise<IssueReport>, message: string): Promise<boolean> {
    setSaving(true)
    setSaveError(null)
    setDone(null)
    try {
      setIssue(await request)
      setDone(message)
      return true
    } catch (err) {
      setSaveError(errorMessage(err))
      // 409: changed meanwhile, e.g. in another tab. Show the issue as it is now.
      if (err instanceof ApiError && err.status === 409) {
        const latest = await issueRequest(id).catch(() => null)
        if (latest) setIssue(latest)
      }
      return false
    } finally {
      setSaving(false)
    }
  }

  const next = issue && nextStatus(issue.status)
  return {
    issue,
    companies: result?.companies ?? [],
    loading: !result,
    error: result?.error ?? null,
    next,
    saving,
    saveError,
    done,
    assign: (company: ServiceCompany, note: string) =>
      save(
        assignCompanyRequest(id, { serviceCompanyId: company.id, note: note.trim() || null }),
        t.assigned(company.name),
      ),
    moveForward: async (comment: string) =>
      next !== null && save(changeStatusRequest(id, { status: next, comment: comment.trim() || null }), t.statusChanged),
  }
}
