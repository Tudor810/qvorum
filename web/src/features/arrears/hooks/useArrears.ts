// ViewModel of the arrears table at one day.
import { errorMessage, type ArrearsRow } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { arrearsRequest } from '../api/arrearsApi'

/** `day` says which day the answer belongs to, so a stale answer is never shown. */
type ListResult = { day: string; rows: ArrearsRow[]; error: string | null }

export function useArrears(day: string) {
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    let cancelled = false
    arrearsRequest(day)
      .then((rows) => {
        if (!cancelled) setResult({ day, rows, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ day, rows: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [day])

  const current = result?.day === day ? result : null
  return { rows: current?.rows ?? [], loading: !current, error: current?.error ?? null }
}
