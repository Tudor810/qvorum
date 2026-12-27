// Model: binds the shared export endpoints to this app's API client.
import { exportArrearsList, exportBillList, exportPaymentList } from '@qvorum/shared'
import { api } from '../../../lib/api'
import type { ExportValues } from '../types'

/** The CSV text of the chosen list. */
export function exportRequest({ list, month, from, to, date }: ExportValues): Promise<string> {
  switch (list) {
    case 'bill':
      return exportBillList(api, month)
    case 'payments':
      return exportPaymentList(api, from, to)
    case 'arrears':
      return exportArrearsList(api, date)
  }
}
