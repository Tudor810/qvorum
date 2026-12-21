// View: UC7 – the apartment's published bills, newest first.
import { formatDate, formatMoney, formatMonth, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/StatusBadge'
import { useAuth } from '../../auth'
import { useBills } from '../hooks/useBills'
import { LoadState } from './LoadState'
import { PayAction } from './PayAction'

const t = strings.bills

export function BillsPage() {
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { bills, unpublishedMonth, loading, error } = useBills(apartmentId)
  const loaded = apartmentId !== null && !loading && !error

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>

      {apartmentId === null ? (
        <p className="alert alert-info">{t.noApartment}</p>
      ) : (
        <p>
          <Link to="/bills/payments">{strings.payments.title}</Link>
        </p>
      )}
      <LoadState loading={loading} error={error} />
      {loaded && bills.length === 0 && <p className="text-muted">{t.empty}</p>}
      {bills.length > 0 && unpublishedMonth && (
        <p className="text-sm text-muted">{t.notPublishedYet(formatMonth(unpublishedMonth))}</p>
      )}

      {bills.length > 0 && (
        <ul className="stack list-plain" aria-label={t.list}>
          {bills.map((bill) => (
            <li key={bill.id} className="card stack">
              <div className="row">
                <h3>{formatMonth(bill.month)}</h3>
                <StatusBadge status={bill.status} label={t.statuses[bill.status]} />
              </div>
              <p>
                <strong>{formatMoney(bill.total)}</strong>
              </p>
              <p className="text-sm text-muted">
                {t.due}: {formatDate(bill.dueDate)}
              </p>
              <div className="row">
                <Link
                  to={`/bills/${bill.month}`}
                  className="btn btn-secondary btn-sm"
                  aria-label={t.viewFor(formatMonth(bill.month))}
                >
                  {t.view}
                </Link>
                <PayAction bill={bill} bills={bills} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
