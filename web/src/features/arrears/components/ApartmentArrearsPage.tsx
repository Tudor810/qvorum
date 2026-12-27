// View: UC19 – the late bills of one apartment, month by month. The administrator also records cash payments.
import { formatDate, formatMoney, formatMonth, ROLES, strings, type BillItem } from '@qvorum/shared'
import { Link, useNavigate, useParams } from 'react-router'
import { StatusBadge } from '../../../components/StatusBadge'
import { useAuth } from '../../auth'
import { useApartmentArrears } from '../hooks/useApartmentArrears'
import { useDay } from '../hooks/useDay'
import { CashPaymentForm } from './CashPaymentForm'
import { DayField } from './DayField'

const t = strings.arrears

export function ApartmentArrearsPage() {
  const { apartmentId } = useParams()
  return <ApartmentArrears key={apartmentId} apartmentId={Number(apartmentId)} />
}

function ApartmentArrears({ apartmentId }: { apartmentId: number }) {
  const { user } = useAuth()
  const canRecord = user?.roles.includes(ROLES.ADMINISTRATOR) === true
  const { day, changeDay } = useDay()
  const navigate = useNavigate()
  const { late, payable, loading, error, saving, saveError, record } = useApartmentArrears(apartmentId, day, canRecord)
  const number = (late[0] ?? payable)?.apartmentNumber

  return (
    <section className="stack">
      <p>
        <Link to={`..?date=${day}`} relative="path">
          ← {t.backToList}
        </Link>
      </p>
      <h2>{number ? t.apartmentNamed(number) : t.apartment}</h2>
      <DayField day={day} onChange={changeDay} />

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
      {!loading && !error && (late.length > 0 ? <LateBills bills={late} /> : <p>{t.emptyApartment}</p>)}

      {saveError && (
        <p className="alert alert-danger" role="alert">
          {saveError}
        </p>
      )}
      {canRecord && !loading && !error && (
        <CashPaymentForm
          key={payable?.id}
          bill={payable}
          saving={saving}
          onRecord={async (bill, paidOn) => {
            const payment = await record(bill, paidOn)
            if (payment) void navigate(`receipts/${payment.id}`)
          }}
        />
      )}
    </section>
  )
}

function LateBills({ bills }: { bills: BillItem[] }) {
  const total = bills.reduce((sum, bill) => sum + bill.total, 0)
  const penalties = bills.reduce((sum, bill) => sum + bill.penalties, 0)

  return (
    <div className="card">
      {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
      <div className="table-scroll" tabIndex={0} role="group" aria-label={t.byMonth}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t.month}</th>
              <th scope="col" className="num">
                {t.total}
              </th>
              <th scope="col" className="num">
                {t.amountDue}
              </th>
              <th scope="col" className="num">
                {t.penalties}
              </th>
              <th scope="col">{t.due}</th>
              <th scope="col">{t.status}</th>
            </tr>
          </thead>
          <tbody>
            {bills.map((bill) => (
              <tr key={bill.id}>
                <th scope="row">{formatMonth(bill.month)}</th>
                <td className="num">
                  <strong>{formatMoney(bill.total)}</strong>
                </td>
                <td className="num">{formatMoney(bill.total - bill.penalties)}</td>
                <td className="num">{formatMoney(bill.penalties)}</td>
                <td>{formatDate(bill.dueDate)}</td>
                <td>
                  {/* For a day in the past, the bill may have been paid since then. */}
                  <StatusBadge status={bill.status} label={strings.bills.statuses[bill.status]} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t.total}</th>
              <td className="num">
                <strong>{formatMoney(total)}</strong>
              </td>
              <td className="num">{formatMoney(total - penalties)}</td>
              <td className="num">{formatMoney(penalties)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
