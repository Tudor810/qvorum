// View: UC10 – "My issues", newest first, with the button to report a new one.
import { formatDate, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useMyIssues } from '../hooks/useMyIssues'
import { IssueStatusBadge } from './IssueStatusBadge'

const t = strings.issues

export function IssuesPage() {
  const { issues, loading, error } = useMyIssues()

  return (
    <section className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>{t.myIssues}</h2>
        <Link to="/issues/new" className="btn btn-primary">
          {t.report}
        </Link>
      </div>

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
      {!loading && !error && issues.length === 0 && <p className="text-muted">{t.empty}</p>}

      {!loading && !error && issues.length > 0 && (
        <ul className="stack list-plain" aria-label={t.myIssues}>
          {issues.map((issue) => (
            <li key={issue.id} className="card stack">
              <div className="row">
                <IssueStatusBadge status={issue.status} />
                <span className="text-sm text-muted">
                  {t.reportedOn} {formatDate(issue.createdAt)}
                </span>
              </div>
              <h3>
                <Link to={`/issues/${issue.id}`}>{t.categories[issue.category]}</Link>
              </h3>
              <p className="text-sm text-muted">{issue.description}</p>
              {issue.serviceCompany && (
                <p className="text-sm">
                  {t.company}: <strong>{issue.serviceCompany.name}</strong>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
