// View: UC22 – what the president has already decided, newest first.
import { formatDate, strings } from '@qvorum/shared'
import { StatusBadge } from '../../../components/StatusBadge'
import { useDecisions } from '../hooks/useDecisions'
import { nameOf } from '../utils/approval'
import { ApprovalDetails } from './ApprovalDetails'

const t = strings.approvals

export function DecisionsPage() {
  const { decisions, loading, error } = useDecisions()

  return (
    <section className="stack">
      <h2>{t.decisions}</h2>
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
      {!loading && !error && decisions.length === 0 && <p className="text-muted">{t.noDecisions}</p>}

      {decisions.length > 0 && (
        <ul className="stack list-plain" aria-label={t.decisions}>
          {decisions.map((approval) => (
            <li key={approval.id} className="card stack">
              <div className="row">
                <StatusBadge status={approval.status} label={t.statuses[approval.status]} />
                <span className="text-sm text-muted">
                  {t.types[approval.type]}
                  {approval.decidedAt && ` · ${t.decidedOn(formatDate(approval.decidedAt))}`}
                </span>
              </div>
              <h3>{nameOf(approval)}</h3>
              {approval.reason && (
                <p>
                  {t.reasonGiven}: {approval.reason}
                </p>
              )}
              <ApprovalDetails approval={approval} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
