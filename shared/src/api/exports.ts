// UC21 – Export lists (docs/api-contract.md). Each answer is the text of a CSV file.
import type { ApiClient } from './client'

/** month: "2026-10". Fails with 404 when the month has no published bill. */
export function exportBillList(api: ApiClient, month: string) {
  return api.getText(`/exports/bill?month=${encodeURIComponent(month)}`, 'text/csv')
}

/** The successful payments made from one day to another, both included ("2026-10-01"). */
export function exportPaymentList(api: ApiClient, from: string, to: string) {
  return api.getText(`/exports/payments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, 'text/csv')
}

export function exportArrearsList(api: ApiClient, date: string) {
  return api.getText(`/exports/arrears?date=${encodeURIComponent(date)}`, 'text/csv')
}
