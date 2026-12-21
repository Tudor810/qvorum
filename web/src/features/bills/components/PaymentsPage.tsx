// View: UC7 – the payment history, with a receipt for each successful payment and a CSV download.
import { formatDate, formatMoney, formatMonth, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/StatusBadge'
import { useAuth } from '../../auth'
import { usePayments } from '../hooks/usePayments'
import { usePaymentsExport } from '../hooks/usePaymentsExport'
import { LoadState } from './LoadState'

const t = strings.payments

export function PaymentsPage() {
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { payments, loading, error } = usePayments(apartmentId)
  const csv = usePaymentsExport(apartmentId)

  return (
    <section className="stack">
      <p>
        <Link to="/bills">← {strings.bills.backToList}</Link>
      </p>
      <h2>{t.title}</h2>

      {apartmentId === null && <p className="alert alert-info">{strings.bills.noApartment}</p>}
      <LoadState loading={loading} error={error} />
      {apartmentId !== null && !loading && !error && payments.length === 0 && <p className="text-muted">{t.empty}</p>}

      {payments.length > 0 && (
        <>
          <div className="card table-scroll">
            <table className="table" aria-label={t.title}>
              <thead>
                <tr>
                  <th scope="col">{t.month}</th>
                  <th scope="col" className="num">
                    {t.amount}
                  </th>
                  <th scope="col">{t.method}</th>
                  <th scope="col">{t.status}</th>
                  <th scope="col">{t.paidAt}</th>
                  <th scope="col">{t.receipt}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{formatMonth(p.month)}</th>
                    <td className="num">{formatMoney(p.amount)}</td>
                    <td>{t.methods[p.method]}</td>
                    <td>
                      <StatusBadge status={p.status} label={t.statuses[p.status]} />
                    </td>
                    <td>{p.paidAt ? formatDate(p.paidAt) : '–'}</td>
                    <td>
                      {p.receiptNumber ? (
                        <Link to={`/bills/payments/${p.id}`} aria-label={t.receiptFor(p.receiptNumber)}>
                          {p.receiptNumber}
                        </Link>
                      ) : (
                        '–'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={csv.exporting}
              onClick={() => void csv.download()}
            >
              {t.exportCsv}
            </button>
          </div>
          <LoadState loading={false} error={csv.error} />
        </>
      )}
    </section>
  )
}
