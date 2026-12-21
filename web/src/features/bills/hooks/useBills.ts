// ViewModel: the apartment's published bills, newest first.
import { errorMessage, type BillItem } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { billsRequest } from '../api/billsApi'
import { monthOf } from '../utils/month'

type ListResult = { bills: BillItem[]; error: string | null }

/** apartmentId null (an administrator's account): nothing to load. */
export function useBills(apartmentId: number | null) {
  const [result, setResult] = useState<ListResult | null>(null)
  const [thisMonth] = useState(() => monthOf(new Date()))

  useEffect(() => {
    if (apartmentId === null) return
    let cancelled = false
    billsRequest(apartmentId)
      .then((bills) => {
        if (!cancelled) setResult({ bills, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ bills: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId])

  const bills = result?.bills ?? []
  return {
    bills,
    /** The current month when its bill is not out yet, to say so on the page; otherwise null. */
    unpublishedMonth: result && !result.error && !bills.some((b) => b.month === thisMonth) ? thisMonth : null,
    loading: apartmentId !== null && !result,
    error: result?.error ?? null,
  }
}
