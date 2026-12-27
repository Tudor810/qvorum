// ViewModel of the edit page: finds the invoice in the list, since the contract has no endpoint for a single one.
import { errorMessage, strings, type Invoice } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { invoicesRequest } from '../api/billingApi'

/** id: undefined for a new invoice, when there is nothing to load. */
export function useInvoice(id: string | undefined) {
  const [result, setResult] = useState<{ id: string; invoice?: Invoice; error: string | null } | null>(null)

  useEffect(() => {
    if (id === undefined) return
    let cancelled = false
    invoicesRequest()
      .then((invoices) => {
        if (cancelled) return
        const invoice = invoices.find((i) => i.id === Number(id))
        setResult({ id, invoice, error: invoice ? null : strings.billing.notFound })
      })
      .catch((err) => {
        if (!cancelled) setResult({ id, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const current = result?.id === id ? result : null
  return { invoice: current?.invoice, loading: id !== undefined && !current, error: current?.error ?? null }
}
