// View: UC10 – one issue report: its status, the assigned company and every status change.
import { formatDate, strings } from '@qvorum/shared'
import { Link, useLocation, useParams } from 'react-router'
import { useIssue } from '../hooks/useIssue'
import { photoSrc } from '../../../lib/photoSrc'
import { IssueStatusBadge } from './IssueStatusBadge'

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
          <article className="card stack">
            <div className="row">
              <IssueStatusBadge status={issue.status} />
              <span className="text-sm text-muted">
                {t.reportedOn} {formatDate(issue.createdAt)} · {t.apartment} {issue.apartmentNumber}
              </span>
            </div>
            <h2>{t.categories[issue.category]}</h2>
            <p style={{ whiteSpace: 'pre-line' }}>{issue.description}</p>
            {issue.photoUrl && (
              <img src={photoSrc(issue.photoUrl)} alt={t.photoAlt} style={{ maxWidth: '100%', borderRadius: 8 }} />
            )}
            {issue.serviceCompany && (
              <p>
                {t.company}: <strong>{issue.serviceCompany.name}</strong> · {issue.serviceCompany.phone}
              </p>
            )}
          </article>

          <section className="card stack" aria-labelledby="issue-history-title">
            <h3 id="issue-history-title">{t.history}</h3>
            <ol className="stack list-plain">
              {issue.history.map((change) => (
                <li key={`${change.status}-${change.changedAt}`} className="stack" style={{ gap: 4 }}>
                  <div className="row">
                    <IssueStatusBadge status={change.status} />
                    <span className="text-sm text-muted">{formatDate(change.changedAt)}</span>
                  </div>
                  {change.comment && <p className="text-sm">{change.comment}</p>}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </section>
  )
}
