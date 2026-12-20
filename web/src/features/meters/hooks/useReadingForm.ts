// ViewModel of the "Send this month's reading" form (POST /meters/{id}/readings, multipart).
import { ApiError, errorMessage, fieldErrorsFrom, type MeterReading } from '@qvorum/shared'
import { useEffect, useMemo, useState } from 'react'
import { submitReadingRequest } from '../api/metersApi'
import { parseReading, photoError, validateReading, type ReadingErrors, type ReadingValues } from '../utils/reading'

const EMPTY: ReadingValues = { value: '', photo: null }

export function useReadingForm(meterId: number, onSaved: (reading: MeterReading) => void) {
  const [values, setValues] = useState<ReadingValues>(EMPTY)
  const [fieldErrors, setFieldErrors] = useState<ReadingErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<MeterReading | null>(null)
  const [loading, setLoading] = useState(false)
  /** Changes when the form is emptied, so the view can reset the file input. */
  const [resetCount, setResetCount] = useState(0)

  // A temporary local address for the chosen photo, released when the photo changes or the page closes.
  const preview = useMemo(
    () => (values.photo && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(values.photo) : null),
    [values.photo],
  )
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  function change<K extends keyof ReadingValues>(name: K, value: ReadingValues[K]) {
    setValues((v) => ({ ...v, [name]: value }))
    setSaved(null)
    if (name === 'photo') setFieldErrors((e) => ({ ...e, photo: photoError(value as File | null) ?? undefined }))
  }

  async function submit() {
    const errors = validateReading(values)
    setFieldErrors(errors)
    setError(null)
    setSaved(null)
    const value = parseReading(values.value)
    if (Object.keys(errors).length > 0 || value === null || !values.photo) return

    setLoading(true)
    try {
      const reading = await submitReadingRequest(meterId, { value, photo: values.photo })
      onSaved(reading)
      setSaved(reading)
      setValues(EMPTY)
      setResetCount((n) => n + 1)
    } catch (err) {
      if (err instanceof ApiError && err.status === 413) {
        setFieldErrors({ photo: errorMessage(err) })
      } else {
        const fields = fieldErrorsFrom(err, values)
        setFieldErrors(fields)
        // 409 "The reading period is closed.", a 400 without fields, network errors…
        if (Object.keys(fields).length === 0) setError(errorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }

  return { values, fieldErrors, error, saved, loading, preview, resetCount, change, submit }
}
