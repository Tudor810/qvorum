// UC7 – View maintenance bill, payment history and receipts (docs/api-contract.md).
import type { BillItem, Id, Payment, Receipt } from '../types'
import type { ApiClient } from './client'

/** The apartment's published bills, newest first. */
export function getBills(api: ApiClient, apartmentId: Id) {
  return api.get<BillItem[]>(`/apartments/${apartmentId}/bills`)
}

/** The bill of one month ("2026-10"). 404 "The bill is not published yet." */
export function getBill(api: ApiClient, apartmentId: Id, month: string) {
  return api.get<BillItem>(`/apartments/${apartmentId}/bills/${encodeURIComponent(month)}`)
}

/** All payments of the apartment, newest first. */
export function getPayments(api: ApiClient, apartmentId: Id) {
  return api.get<Payment[]>(`/apartments/${apartmentId}/payments`)
}

/** 404 when the payment did not succeed. */
export function getReceipt(api: ApiClient, paymentId: Id) {
  return api.get<Receipt>(`/payments/${paymentId}/receipt`)
}

/** The payment history as CSV text. */
export function exportPayments(api: ApiClient, apartmentId: Id) {
  return api.getText(`/apartments/${apartmentId}/payments/export`, 'text/csv')
}
