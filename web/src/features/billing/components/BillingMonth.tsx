// View: the chosen month (?month=2026-10), its invoices and its bill. The president sees it without the buttons.
import { formatMonth, strings } from '@qvorum/shared'
import { useEffect, useId } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useMonthBilling } from '../hooks/useMonthBilling'
import { monthOptions, parseMonth } from '../utils/month'
import { InvoiceTable } from './InvoiceTable'
import { MonthBill } from './MonthBill'

const t = strings.billing

export function BillingMonth({ readOnly = false }: { readOnly?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const month = parseMonth(searchParams.get('month'))
  // Set by the form page.
  const message = (useLocation().state as { message?: string } | null)?.message ?? null
  const id = useId()

  return (
    <>
      <div className="row">
        <div className="field input-short">
          <label className="label" htmlFor={id}>
            {t.month}
          </label>
          <select id={id} className="input" value={month} onChange={(e) => setSearchParams({ month: e.target.value })}>
            {monthOptions(month).map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Month key={month} month={month} message={message} readOnly={readOnly} />
    </>
  )
}

function Month({ month, message, readOnly }: { month: string; message: string | null; readOnly: boolean }) {
  const billing = useMonthBilling(month, message)
  const navigate = useNavigate()

  // The browser keeps the message in its history: without this, a refresh would show it again when it is outdated.
  useEffect(() => {
    if (message) void navigate({ search: `?month=${month}` }, { replace: true, state: null })
  }, [message, month, navigate])

  if (billing.loading) {
    return (
      <p className="text-muted" role="status">
        {strings.common.loading}
      </p>
    )
  }
  if (billing.error) {
    return (
      <p className="alert alert-danger" role="alert">
        {billing.error}
      </p>
    )
  }
  return (
    <>
      <InvoiceTable
        month={month}
        invoices={billing.invoices}
        readOnly={readOnly || billing.bill?.status === 'PUBLISHED'}
        busy={billing.busy}
        error={billing.invoiceError}
        done={billing.invoiceDone}
        onDelete={billing.removeInvoice}
      />
      <MonthBill
        bill={billing.bill}
        hasInvoices={billing.invoices.length > 0}
        readOnly={readOnly}
        busy={billing.busy}
        error={billing.billError}
        done={billing.billDone}
        onGenerate={billing.generate}
        onPublish={billing.publish}
      />
    </>
  )
}
