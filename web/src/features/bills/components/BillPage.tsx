// View: UC7 – one month's bill: the expenses, what is carried over, and the total.
import { formatDate, formatMoney, formatMonth, strings, type BillItem } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { StatusBadge } from '../../../components/StatusBadge'
import { useAuth } from '../../auth'
import { useBill } from '../hooks/useBill'
import { useBills } from '../hooks/useBills'
import { LoadState } from './LoadState'
import { PayAction } from './PayAction'

const t = strings.bills

export function BillPage() {
  const { month = '' } = useParams()
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { bill, loading, error } = useBill(apartmentId, month)
  // Only to know which bill is payable; without the list there is just no Pay button.
  const { bills } = useBills(apartmentId)

  return (
    <section className="stack">
      <p>
        <Link to="/bills">← {t.backToList}</Link>
      </p>
      {apartmentId === null && <p className="alert alert-info">{t.noApartment}</p>}
      <LoadState loading={loading} error={error} />
      {bill && <BillDetails bill={bill} />}
      {bill && (
        <div className="row">
          <PayAction bill={bill} bills={bills} />
        </div>
      )}
    </section>
  )
}

function BillDetails({ bill }: { bill: BillItem }) {
  return (
    <>
      <div className="row">
        <h2>{t.billFor(formatMonth(bill.month))}</h2>
        <StatusBadge status={bill.status} label={t.statuses[bill.status]} />
      </div>
      <p className="text-muted">
        {t.apartment} {bill.apartmentNumber} · {t.due}: {formatDate(bill.dueDate)}
      </p>

      <section className="card stack" aria-labelledby="bill-breakdown-title">
        <h3 id="bill-breakdown-title">{t.breakdown}</h3>
        {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
        <div className="table-scroll" tabIndex={0} role="group" aria-label={t.breakdown}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.expense}</th>
                <th scope="col">{t.split}</th>
                <th scope="col" className="num">
                  {t.amount}
                </th>
              </tr>
            </thead>
            <tbody>
              {bill.lines.map((line, i) => (
                // The contract gives lines no id, and two invoices can share a category.
                <tr key={i}>
                  <td>{line.category}</td>
                  <td>{t.splitMethods[line.splitMethod]}</td>
                  <td className="num">{formatMoney(line.amount)}</td>
                </tr>
              ))}
              {bill.arrears > 0 && (
                <tr>
                  <td colSpan={2}>{t.arrears}</td>
                  <td className="num">{formatMoney(bill.arrears)}</td>
                </tr>
              )}
              {bill.penalties > 0 && (
                <tr>
                  <td colSpan={2}>{t.penalties}</td>
                  <td className="num">{formatMoney(bill.penalties)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={2}>
                  {t.total}
                </th>
                <td className="num">
                  <strong>{formatMoney(bill.total)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </>
  )
}
