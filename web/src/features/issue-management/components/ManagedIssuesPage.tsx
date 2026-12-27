// View: UC17 – the building's issue reports, with filters, and the service companies below them.
import { formatDate, ISSUE_CATEGORIES, ISSUE_STATUSES, strings } from '@qvorum/shared'
import { useId } from 'react'
import { Link } from 'react-router'
import { useAssociations } from '../../associations'
import { IssueStatusBadge } from '../../issues'
import { useManagedIssues } from '../hooks/useManagedIssues'
import { ServiceCompanies } from './ServiceCompanies'

const t = strings.issueManagement
const i = strings.issues

export function ManagedIssuesPage() {
  const { selected } = useAssociations()
  if (!selected) {
    return (
      <section className="stack">
        <h2>{t.title}</h2>
        <p className="text-muted">{t.noAssociation}</p>
      </section>
    )
  }
  return (
    <>
      <Issues />
      <ServiceCompanies />
    </>
  )
}

function Issues() {
  const { issues, loading, error, status, category, changeFilter } = useManagedIssues()
  const id = useId()

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor={`${id}-status`}>
            {t.status}
          </label>
          <select
            id={`${id}-status`}
            className="input"
            value={status ?? ''}
            onChange={(e) => changeFilter('status', e.target.value)}
          >
            <option value="">{t.all}</option>
            {ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {i.statuses[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor={`${id}-category`}>
            {i.category}
          </label>
          <select
            id={`${id}-category`}
            className="input"
            value={category ?? ''}
            onChange={(e) => changeFilter('category', e.target.value)}
          >
            <option value="">{t.all}</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {i.categories[c]}
              </option>
            ))}
          </select>
        </div>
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
      {!loading && !error && issues.length === 0 && (
        <p className="text-muted">{status || category ? t.emptyFilter : t.empty}</p>
      )}

      {issues.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.issue}</th>
                  <th scope="col">{t.status}</th>
                  <th scope="col">{i.reportedOn}</th>
                  <th scope="col">{i.company}</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((issue) => (
                  <tr key={issue.id}>
                    <th scope="row">
                      <Link to={`/admin/issues/${issue.id}`}>
                        {t.openFor(i.categories[issue.category], issue.apartmentNumber)}
                      </Link>
                    </th>
                    <td>
                      <IssueStatusBadge status={issue.status} />
                    </td>
                    <td>{formatDate(issue.createdAt)}</td>
                    <td>{issue.serviceCompany?.name ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
