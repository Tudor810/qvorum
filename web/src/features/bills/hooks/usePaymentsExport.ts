// ViewModel of "Download as CSV" (GET /apartments/{id}/payments/export).
import { errorMessage, strings } from '@qvorum/shared'
import { useState } from 'react'
import { exportPaymentsRequest } from '../api/billsApi'
import { saveCsv } from '../utils/saveFile'

export function usePaymentsExport(apartmentId: number | null) {
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function download() {
    if (apartmentId === null) return
    setExporting(true)
    setError(null)
    try {
      saveCsv(await exportPaymentsRequest(apartmentId), strings.payments.exportFile)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  return { exporting, error, download }
}
