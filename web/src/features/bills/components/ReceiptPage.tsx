// View: UC7 – the receipt of a payment, to print or save as PDF from the browser's print window.
import { formatDate, formatMoney, formatMonth, strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { useReceipt } from '../hooks/useReceipt'
import { LoadState } from './LoadState'

const t = strings.payments

export function ReceiptPage() {
  const { id } = useParams()
  const { receipt, loading, error } = useReceipt(Number(id))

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
    <section className="stack">
      <p className="no-print">
        <Link to="/bills/payments">← {t.backToHistory}</Link>
      </p>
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
    </section>
  )
}
