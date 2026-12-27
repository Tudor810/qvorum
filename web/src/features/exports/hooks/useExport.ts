// ViewModel of the export form (GET /exports/...): asks for the file and saves it.
import { errorMessage, strings } from '@qvorum/shared'
import { useState } from 'react'
import { saveCsv } from '../../bills'
import { exportRequest } from '../api/exportsApi'
import type { ExportErrors, ExportValues } from '../types'
import { fileNameOf, hasRows, initialValues, validateExport } from '../utils/export'

const t = strings.exports

export function useExport() {
  const [values, setValues] = useState<ExportValues>(() => initialValues())
  const [errors, setErrors] = useState<ExportErrors>({})
  const [error, setError] = useState<string | null>(null)
  /** What happened: the file was saved, or there was nothing to save. */
  const [result, setResult] = useState<{ saved: boolean; message: string } | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  function clearMessages() {
    setErrors({})
    setError(null)
    setResult(null)
  }

  async function download() {
    clearMessages()
    const found = validateExport(values)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      setRefusals((n) => n + 1)
      return
    }

    setLoading(true)
    try {
      const csv = await exportRequest(values)
      if (!hasRows(csv)) {
        setResult({ saved: false, message: t.noData })
        return
      }
      const fileName = fileNameOf(values)
      saveCsv(csv, fileName)
      setResult({ saved: true, message: t.downloaded(fileName) })
    } catch (err) {
      setError(errorMessage(err)) // 404: the month has no published bill
    } finally {
      setLoading(false)
    }
  }

  return {
    values,
    errors,
    error,
    result,
    loading,
    refusals,
    change: (change: Partial<ExportValues>) => {
      setValues((v) => ({ ...v, ...change }))
      clearMessages()
    },
    download,
  }
}
