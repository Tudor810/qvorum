// ViewModel of the "Declare a change" form (PUT /apartments/{id}/occupancy).
import { ApiError, errorMessage, fieldErrorsFrom, type OccupancyDeclaration } from '@qvorum/shared'
import { useState } from 'react'
import { declareOccupancyRequest } from '../api/occupantsApi'
import {
  monthOf,
  toOccupancyInput,
  validateDeclaration,
  type DeclarationErrors,
  type DeclarationValues,
} from '../utils/validation'

export function useDeclarationForm(
  apartmentId: number,
  current: OccupancyDeclaration | null,
  onSaved: (declaration: OccupancyDeclaration) => void,
) {
  // A function, so today's month is computed once, when the form opens (default: the current month).
  const [values, setValues] = useState<DeclarationValues>(() => ({
    occupants: current ? String(current.occupants) : '',
    month: monthOf(new Date()),
  }))
  const [fieldErrors, setFieldErrors] = useState<DeclarationErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)

  function change(name: keyof DeclarationValues, value: string) {
    setValues((v) => ({ ...v, [name]: value }))
    setSaved(false)
  }

  async function submit() {
    const errors = validateDeclaration(values)
    setFieldErrors(errors)
    setError(null)
    setSaved(false)
    if (Object.keys(errors).length > 0) return

    setLoading(true)
    try {
      onSaved(await declareOccupancyRequest(apartmentId, toOccupancyInput(values)))
      setSaved(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // "This month is already billed." belongs next to the month.
        setFieldErrors({ month: errorMessage(err) })
      } else {
        // The server names its fields occupants / validFrom; the form calls the second one month.
        const fields = fieldErrorsFrom(err, { occupants: '', validFrom: '' })
        const mapped: DeclarationErrors = { occupants: fields.occupants, month: fields.validFrom }
        if (mapped.occupants || mapped.month) setFieldErrors(mapped)
        else setError(errorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }

  return { values, fieldErrors, error, saved, loading, change, submit }
}
