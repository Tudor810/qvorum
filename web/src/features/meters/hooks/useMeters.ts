// ViewModel of the meters list: the apartment's meters with their last reading.
import { errorMessage, type Meter } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { metersRequest } from '../api/metersApi'

type ListResult = { meters: Meter[]; error: string | null }

/** apartmentId null (an administrator's account): nothing to load. */
export function useMeters(apartmentId: number | null) {
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    if (apartmentId === null) return
    let cancelled = false
    metersRequest(apartmentId)
      .then((meters) => {
        if (!cancelled) setResult({ meters, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ meters: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId])

  return {
    meters: result?.meters ?? [],
    loading: apartmentId !== null && !result,
    error: result?.error ?? null,
  }
}
