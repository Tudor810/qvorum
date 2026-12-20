// ViewModel of the "Report an issue" form (POST /issues, multipart).
import { errorMessage, fieldErrorsFrom, ApiError, type IssueReport } from '@qvorum/shared'
import { useEffect, useMemo, useState } from 'react'
import { reportIssueRequest } from '../api/issuesApi'
import { photoError, validateReport, type ReportErrors, type ReportValues } from '../utils/validation'

export function useReportIssue() {
  const [values, setValues] = useState<ReportValues>({ category: '', description: '', photo: null })
  const [fieldErrors, setFieldErrors] = useState<ReportErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // A temporary local address for the chosen photo, released when the photo changes or the page closes.
  const preview = useMemo(
    () => (values.photo && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(values.photo) : null),
    [values.photo],
  )
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  function change<K extends keyof ReportValues>(name: K, value: ReportValues[K]) {
    setValues((v) => ({ ...v, [name]: value }))
    // A wrong photo is reported as soon as it is chosen, not only on submit.
    if (name === 'photo') setFieldErrors((e) => ({ ...e, photo: photoError(value as File | null) ?? undefined }))
  }

  /** Resolves to the saved issue, so the view can open it; null when something is wrong. */
  async function submit(): Promise<IssueReport | null> {
    const errors = validateReport(values)
    setFieldErrors(errors)
    setError(null)
    if (Object.keys(errors).length > 0 || !values.category) return null

    setLoading(true)
    try {
      return await reportIssueRequest({
        category: values.category,
        description: values.description.trim(),
        photo: values.photo,
      })
    } catch (err) {
      if (err instanceof ApiError && err.status === 413) {
        setFieldErrors({ photo: errorMessage(err) })
      } else {
        const fields = fieldErrorsFrom(err, values)
        setFieldErrors(fields)
        if (Object.keys(fields).length === 0) setError(errorMessage(err))
      }
      return null
    } finally {
      setLoading(false)
    }
  }

  return { values, fieldErrors, error, loading, preview, change, submit }
}
