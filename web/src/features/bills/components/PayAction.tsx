// View: the Pay button of an unpaid bill, or where to pay it when a newer bill already includes it.
import { formatMonth, strings, type BillItem } from '@qvorum/shared'
import { Link } from 'react-router'
import { payableBill } from '../utils/payable'

const t = strings.pay

/** bills: all the bills of the apartment, to know which one is payable. */
export function PayAction({ bill, bills }: { bill: BillItem; bills: BillItem[] }) {
  const payable = payableBill(bills)
  if (bill.status === 'PAID' || !payable) return null

  if (payable.month !== bill.month) {
    return (
      <Link to={`/bills/${payable.month}`} className="text-sm">
        {t.includedIn(formatMonth(payable.month))}
      </Link>
    )
  }
  return (
    <Link to={`/bills/${bill.month}/pay`} className="btn btn-primary btn-sm" aria-label={t.payFor(formatMonth(bill.month))}>
      {t.pay}
    </Link>
  )
}
