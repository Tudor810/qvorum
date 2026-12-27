// View: UC7 – the receipt of a payment, to print or save as PDF from the browser's print window.
import { strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { ReceiptDetails } from './ReceiptDetails'

export function ReceiptPage() {
  const { id } = useParams()

  return (
    <section className="stack">
      <p className="no-print">
        <Link to="/bills/payments">← {strings.payments.backToHistory}</Link>
      </p>
      <ReceiptDetails paymentId={Number(id)} />
    </section>
  )
}
