// View: the invoices and the bill of the president's association, read-only. Expenses are approved on their own page (UC22).
import { strings } from '@qvorum/shared'
import { BillingMonth } from './BillingMonth'

export function BuildingInvoicesPage() {
  return (
    <>
      <h2>{strings.billing.title}</h2>
      <BillingMonth readOnly />
    </>
  )
}
