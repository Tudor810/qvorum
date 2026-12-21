// ViewModel of one month's bill. A month that is not published gives the server's message as the error.
import { errorMessage, type BillItem } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { billRequest } from '../api/billsApi'

/** `month` says which bill the answer belongs to, so a stale answer is never shown. */
type BillResult = { month: string; bill: BillItem | null; error: string | null }

/** apartmentId null (an administrator's account): nothing to load. */
export function useBill(apartmentId: number | null, month: string) {
  const [result, setResult] = useState<BillResult | null>(null)

  useEffect(() => {
    if (apartmentId === null) return
    let cancelled = false
    billRequest(apartmentId, month)
      .then((bill) => {
        if (!cancelled) setResult({ month, bill, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ month, bill: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId, month])

  const current = result?.month === month ? result : null
  return {
    bill: current?.bill ?? null,
    loading: apartmentId !== null && !current,
    error: current?.error ?? null,
  }
}
