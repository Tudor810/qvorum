// ViewModel of one meter's reading history, newest first; a new reading replaces the same month's.
import { errorMessage, type MeterReading } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { readingsRequest } from '../api/metersApi'

/** `meterId` says which meter the answer belongs to, so a stale answer is never shown. */
type HistoryResult = { meterId: number; readings: MeterReading[]; error: string | null }

/** meterId null: the meter is not known (yet), nothing to load. */
export function useMeterReadings(meterId: number | null) {
  const [result, setResult] = useState<HistoryResult | null>(null)

  useEffect(() => {
    if (meterId === null) return
    let cancelled = false
    readingsRequest(meterId)
      .then((readings) => {
        if (!cancelled) setResult({ meterId, readings, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ meterId, readings: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [meterId])

  const current = result?.meterId === meterId ? result : null

  function added(reading: MeterReading) {
    if (!current) return
    const others = current.readings.filter((r) => r.month !== reading.month)
    setResult({ ...current, readings: [reading, ...others].sort((a, b) => b.month.localeCompare(a.month)) })
  }

  return {
    readings: current?.readings ?? [],
    loading: meterId !== null && !current,
    error: current?.error ?? null,
    added,
  }
}
