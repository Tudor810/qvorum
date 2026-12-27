// View: the receipt of a payment, with a Print button. Used by the resident and, for cash, by the administrator.
import { formatDate, formatMoney, formatMonth, strings } from '@qvorum/shared'
import { useReceipt } from '../hooks/useReceipt'
import { LoadState } from './LoadState'

const t = strings.payments

export function ReceiptDetails({ paymentId }: { paymentId: number }) {
  const { receipt, loading, error } = useReceipt(paymentId)

  const rows = receipt && [
    [t.association, receipt.associationName],
    [t.fiscalCode, receipt.fiscalCode],
    [t.apartment, receipt.apartmentNumber],
    [t.payer, receipt.payerName],
    [t.month, formatMonth(receipt.month)],
    [t.amount, formatMoney(receipt.amount)],
    [t.method, t.methods[receipt.method]],
    [t.paidAt, formatDate(receipt.paidAt)],
  ]

  return (
    <>
      <LoadState loading={loading} error={error} />

      {receipt && rows && (
        <>
          <h2>{t.receiptTitle(receipt.receiptNumber)}</h2>
          <div className="card table-scroll">
            <table className="table" aria-label={t.receipt}>
              <tbody>
                {rows.map(([label, value]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    <td>{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row no-print">
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              {t.print}
            </button>
          </div>
        </>
      )}
    </>
  )
}
