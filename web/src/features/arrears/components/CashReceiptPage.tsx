// View: UC19 – the receipt of a cash payment, to print for the resident.
import { strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { ReceiptDetails } from '../../bills'

export function CashReceiptPage() {
  const { apartmentId, id } = useParams()

  return (
    <section className="stack">
      <p className="no-print">
        <Link to={`/admin/arrears/${apartmentId}`}>← {strings.arrears.backToApartment}</Link>
      </p>
      <ReceiptDetails paymentId={Number(id)} />
    </section>
  )
}
