// ViewModel of the Occupants page: the apartment's current declaration (GET), kept up to date after a change.
import { ApiError, errorMessage, type OccupancyDeclaration } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { occupancyRequest } from '../api/occupantsApi'

type LoadResult = { declaration: OccupancyDeclaration | null; error: string | null }

/** apartmentId null (an administrator's account): nothing to load. */
export function useOccupancy(apartmentId: number | null) {
  const [result, setResult] = useState<LoadResult | null>(null)

  useEffect(() => {
    if (apartmentId === null) return
    let cancelled = false
    occupancyRequest(apartmentId)
      .then((declaration) => {
        if (!cancelled) setResult({ declaration, error: null })
      })
      .catch((err) => {
        if (cancelled) return
        // 404: no declaration yet. The page shows the form so the resident can make the first one.
        if (err instanceof ApiError && err.status === 404) setResult({ declaration: null, error: null })
        else setResult({ declaration: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId])

  return {
    declaration: result?.declaration ?? null,
    loading: apartmentId !== null && !result,
    error: result?.error ?? null,
    declared: (declaration: OccupancyDeclaration) => setResult({ declaration, error: null }),
  }
}
