// ViewModel of the president's apartments page. The server already sorts them by staircase and number.
import { errorMessage, type Apartment } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { apartmentsRequest } from '../api/apartmentsApi'
import { wrongShareTotal } from '../utils/apartment'

export function useBuildingApartments() {
  /** null: still loading. */
  const [result, setResult] = useState<{ apartments: Apartment[]; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    apartmentsRequest()
      .then((apartments) => {
        if (!cancelled) setResult({ apartments, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ apartments: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  const apartments = result?.apartments ?? []
  return {
    apartments,
    /** The total of the shares when it is not 100%. */
    shareTotal: wrongShareTotal(apartments),
    loading: !result,
    error: result?.error ?? null,
  }
}
