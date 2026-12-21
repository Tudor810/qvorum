// View: UC8 – pay a bill by card: amount → card details → result.
import { formatMoney, formatMonth, strings, type BillItem } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../auth'
import { useBills } from '../hooks/useBills'
import { usePayment } from '../hooks/usePayment'
import { payableBill } from '../utils/payable'
import { CardSimulator } from './CardSimulator'
import { LoadState } from './LoadState'
import { StripeCardForm } from './StripeCardForm'

const t = strings.pay

export function PayPage() {
  const { month = '' } = useParams()
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { bills, loading, error } = useBills(apartmentId)
  const bill = bills.find((b) => b.month === month) ?? null

  return (
    <section className="stack">
      <p>
        <Link to={bill ? `/bills/${bill.month}` : '/bills'}>← {bill ? t.backToBill : strings.bills.backToList}</Link>
      </p>
      {apartmentId === null && <p className="alert alert-info">{strings.bills.noApartment}</p>}
      <LoadState loading={loading} error={error} />
      {apartmentId !== null && !loading && !error && !bill && <LoadState loading={false} error={t.billNotFound} />}
      {bill && (
        <>
          <h2>{t.title(formatMonth(bill.month))}</h2>
          <PayBill key={bill.id} bill={bill} payable={payableBill(bills)} />
        </>
      )}
    </section>
  )
}

function PayBill({ bill, payable }: { bill: BillItem; payable: BillItem | null }) {
  const { step, starting, error, start, confirm, tryAgain } = usePayment()

  if (bill.status === 'PAID') return <p className="alert alert-success">{t.alreadyPaid}</p>
  if (payable && payable.id !== bill.id) {
    return (
      <p className="alert alert-info">
        <Link to={`/bills/${payable.month}/pay`}>{t.includedIn(formatMonth(payable.month))}</Link>
      </p>
    )
  }

  switch (step.name) {
    case 'review':
      return (
        <div className="card stack">
          <p>
            {t.amount}: <strong>{formatMoney(bill.total)}</strong>
          </p>
          {bill.arrears > 0 && <p className="text-sm text-muted">{t.coversOlder}</p>}
          <LoadState loading={false} error={error} />
          <div className="row">
            <button type="button" className="btn btn-primary" disabled={starting} onClick={() => void start(bill.id)}>
              {t.continue}
            </button>
          </div>
        </div>
      )

    case 'card': {
      const { started } = step
      const onDone = (cardError: string | null) => void confirm(started.paymentId, cardError)
      return (
        <>
          <p>
            {t.amount}: <strong>{formatMoney(started.amount)}</strong>
          </p>
          {started.clientSecret.startsWith('mock_') ? (
            <CardSimulator clientSecret={started.clientSecret} onDone={onDone} />
          ) : (
            <StripeCardForm started={started} onDone={onDone} />
          )}
        </>
      )
    }

    case 'confirming':
      return (
        <p className="text-muted" role="status">
          {t.confirming}
        </p>
      )

    case 'unconfirmed':
      return (
        <div className="card stack">
          <p className="alert alert-warning" role="alert">
            {step.error ? t.unconfirmed : t.pending}
          </p>
          {step.error && <p className="text-sm text-muted">{step.error}</p>}
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void confirm(step.paymentId, step.cardError)}
            >
              {t.checkAgain}
            </button>
          </div>
        </div>
      )

    case 'succeeded':
      return (
        <div className="card stack">
          <p className="alert alert-success" role="status">
            {t.succeeded(formatMoney(step.payment.amount))}
          </p>
          <div className="row">
            <Link to={`/bills/payments/${step.payment.id}`} className="btn btn-primary">
              {t.viewReceipt}
            </Link>
          </div>
        </div>
      )

    case 'failed':
      return (
        <div className="card stack">
          <p className="alert alert-danger" role="alert">
            {step.cardError} {t.failed}
          </p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={tryAgain}>
              {t.tryAgain}
            </button>
          </div>
        </div>
      )
  }
}
