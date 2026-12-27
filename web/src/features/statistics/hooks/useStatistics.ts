// ViewModel of the statistics: the filters live in the address, so a refresh keeps them.
import { errorMessage, strings } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { statisticsRequest, type Statistics } from '../api/statisticsApi'
import { parseFilters } from '../utils/period'

/** `key` says which filters the answer belongs to. */
type LoadResult = { key: string; error: string | null }

export function useStatistics() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { from, to, meterType } = parseFilters(searchParams)
  const key = `${from}/${to}/${meterType}`
  const periodError = from > to ? strings.statistics.periodInvalid : null
  const [result, setResult] = useState<LoadResult | null>(null)
  /** Stays on screen while the next one loads, together with the meter type it was asked for. */
  const [data, setData] = useState<(Statistics & { meterType: typeof meterType }) | null>(null)

  useEffect(() => {
    if (periodError) return
    let cancelled = false
    statisticsRequest({ from, to }, meterType)
      .then((statistics) => {
        if (cancelled) return
        setData({ ...statistics, meterType })
        setResult({ key, error: null })
      })
      .catch((err) => {
        if (cancelled) return
        setData(null)
        setResult({ key, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [key, from, to, meterType, periodError])

  const current = result?.key === key ? result : null
  return {
    from,
    to,
    meterType,
    periodError,
    data: periodError ? null : data,
    loading: !periodError && !current,
    error: current?.error ?? null,
    changeFilter: (name: 'from' | 'to' | 'meter', value: string) =>
      setSearchParams(
        (params) => {
          params.set(name, value)
          return params
        },
        { replace: true },
      ),
  }
}
