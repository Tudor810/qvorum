// ViewModel of the calendar: the deadlines of the month in the address, and deleting one.
import { errorMessage, strings, type Deadline } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { deleteDeadlineRequest, monthDeadlinesRequest } from '../api/calendarApi'
import { parseMonth } from '../utils/month'

/** `month` says which month the answer belongs to, so a stale answer is never shown. */
type MonthResult = { month: string; deadlines: Deadline[]; error: string | null }

export function useCalendar() {
  const [searchParams, setSearchParams] = useSearchParams()
  const month = parseMonth(searchParams.get('month'))
  const [result, setResult] = useState<MonthResult | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    monthDeadlinesRequest(month)
      .then((deadlines) => {
        if (!cancelled) setResult({ month, deadlines, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ month, deadlines: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [month])

  function clearMessages() {
    setDeleteError(null)
    setDeleted(null)
  }

  async function remove({ id, title }: Deadline) {
    setDeletingId(id)
    clearMessages()
    try {
      await deleteDeadlineRequest(id)
      setResult((r) => r && { ...r, deadlines: r.deadlines.filter((d) => d.id !== id) })
      setDeleted(strings.calendar.deleted(title))
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  const current = result?.month === month ? result : null
  return {
    month,
    deadlines: current?.deadlines ?? [],
    loading: !current,
    error: current?.error ?? null,
    deletingId,
    deleteError,
    deleted,
    openMonth: (next: string) => {
      clearMessages()
      setSearchParams({ month: next })
    },
    remove,
  }
}
