// ViewModel of the edit page: loads the deadline to edit.
import { errorMessage, strings, type Deadline } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { deadlineRequest } from '../api/calendarApi'

/** id: undefined for a new deadline, when there is nothing to load. */
export function useDeadline(id: string | undefined) {
  const [result, setResult] = useState<{ id: string; deadline?: Deadline; error: string | null } | null>(null)

  useEffect(() => {
    if (id === undefined) return
    let cancelled = false
    deadlineRequest(Number(id))
      .then((deadline) => {
        if (!cancelled) setResult({ id, deadline, error: deadline ? null : strings.calendar.notFound })
      })
      .catch((err) => {
        if (!cancelled) setResult({ id, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const current = result?.id === id ? result : null
  return { deadline: current?.deadline, loading: id !== undefined && !current, error: current?.error ?? null }
}
