// ViewModel: the apartment's payments, newest first.
import { errorMessage, type Payment } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { paymentsRequest } from '../api/billsApi'

type ListResult = { payments: Payment[]; error: string | null }

/** apartmentId null (an administrator's account): nothing to load. */
export function usePayments(apartmentId: number | null) {
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    if (apartmentId === null) return
    let cancelled = false
    paymentsRequest(apartmentId)
      .then((payments) => {
        if (!cancelled) setResult({ payments, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ payments: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId])

  return {
    payments: result?.payments ?? [],
    loading: apartmentId !== null && !result,
    error: result?.error ?? null,
  }
}
