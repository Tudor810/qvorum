// View: one issue report as the president sees it: only its details and history.
import { strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { IssueDetails, useIssue } from '../../issues'

export function BuildingIssuePage() {
  const { id } = useParams()
  const { issue, loading, error } = useIssue(Number(id), useLocation().key)

  return (
    <section className="stack">
      <p>
        <Link to="/president/issues">← {strings.issueManagement.backToList}</Link>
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
      {issue && <IssueDetails issue={issue} />}
    </section>
  )
}
