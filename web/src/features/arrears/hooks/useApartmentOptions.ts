// ViewModel of the apartment picker: every apartment of the selected association.
import { errorMessage, type Apartment } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { apartmentsRequest } from '../api/arrearsApi'

export function useApartmentOptions() {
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

  return { apartments: result?.apartments ?? [], loading: !result, error: result?.error ?? null }
}
