// View: UC10 – one issue report: its status, the assigned company and every status change.
import { strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { useIssue } from '../hooks/useIssue'
import { IssueDetails } from './IssueDetails'

const t = strings.issues

export function IssuePage() {
  const { id } = useParams()
  const location = useLocation()
  const { issue, loading, error } = useIssue(Number(id), location.key)
  // Set by the report form, so the page can confirm the report was sent.
  const justSent = (location.state as { justSent?: boolean } | null)?.justSent === true

  return (
    <section className="stack">
      <p>
        <Link to="/issues">← {t.backToList}</Link>
      </p>

      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}

      {issue && (
        <>
          {justSent && (
            <p className="alert alert-success" role="status">
              {t.sent}
            </p>
          )}
          <IssueDetails issue={issue} />
        </>
      )}
    </section>
  )
}
