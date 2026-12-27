// ViewModel of the deadline form (POST /deadlines, PUT /deadlines/{id}).
import { errorMessage, fieldErrorsFrom, type Deadline } from '@qvorum/shared'
import { useState } from 'react'
import { saveDeadlineRequest } from '../api/calendarApi'
import type { DeadlineErrors, DeadlineValues } from '../types'
import { toInput, toValues, validateDeadline } from '../utils/deadline'

/** deadline: the one to edit; undefined to add a new one. */
export function useDeadlineForm(deadline?: Deadline) {
  const [values, setValues] = useState<DeadlineValues>(() => toValues(deadline))
  const [errors, setErrors] = useState<DeadlineErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: DeadlineErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved deadline, or null when something is wrong. */
  async function submit(): Promise<Deadline | null> {
    setError(null)
    if (refused(validateDeadline(values, deadline))) return null

    setLoading(true)
    try {
      return await saveDeadlineRequest(toInput(values), deadline?.id)
    } catch (err) {
      if (!refused(fieldErrorsFrom(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  function change<K extends keyof DeadlineValues>(name: K, value: DeadlineValues[K]) {
    setValues((v) => ({ ...v, [name]: value }))
  }

  return { values, errors, error, loading, refusals, change, submit }
}
