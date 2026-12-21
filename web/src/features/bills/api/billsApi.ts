// Model: binds the shared bill and payment endpoints to this app's API client.
import { exportPayments, getBill, getBills, getPayments, getReceipt, type Id } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function billsRequest(apartmentId: Id) {
  return getBills(api, apartmentId)
}

export function billRequest(apartmentId: Id, month: string) {
  return getBill(api, apartmentId, month)
}

export function paymentsRequest(apartmentId: Id) {
  return getPayments(api, apartmentId)
}

export function receiptRequest(paymentId: Id) {
  return getReceipt(api, paymentId)
}

export function exportPaymentsRequest(apartmentId: Id) {
  return exportPayments(api, apartmentId)
}
