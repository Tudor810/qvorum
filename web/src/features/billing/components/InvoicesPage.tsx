// View: UC16 – one month at a time: its invoices, then the maintenance bill made from them.
import { strings } from '@qvorum/shared'
import { useAssociations } from '../../associations'
import { BillingMonth } from './BillingMonth'

const t = strings.billing

export function InvoicesPage() {
  const { selected } = useAssociations()

  return (
    <>
      <h2>{t.title}</h2>
      {selected ? <BillingMonth /> : <p className="text-muted">{t.noAssociation}</p>}
    </>
  )
}
