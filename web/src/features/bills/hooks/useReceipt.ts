// ViewModel of the receipt of one payment.
import { errorMessage, type Receipt } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { receiptRequest } from '../api/billsApi'

/** `id` says which payment the answer belongs to, so a stale answer is never shown. */
type ReceiptResult = { id: number; receipt: Receipt | null; error: string | null }

export function useReceipt(id: number) {
  const [result, setResult] = useState<ReceiptResult | null>(null)

  useEffect(() => {
    let cancelled = false
    receiptRequest(id)
      .then((receipt) => {
        if (!cancelled) setResult({ id, receipt, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ id, receipt: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  // Object.is, not ===: a bad id in the address is NaN, which never equals itself.
  const current = result && Object.is(result.id, id) ? result : null
  return { receipt: current?.receipt ?? null, loading: !current, error: current?.error ?? null }
}
