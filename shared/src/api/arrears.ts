// UC19 – View arrears, calculate penalties and record cash payments (docs/api-contract.md).
import type { ArrearsRow, BillItem, CashPaymentInput, Id, IsoDate, Payment } from '../types'
import type { ApiClient } from './client'

/** The apartments in arrears at the end of that day. */
export function getArrears(api: ApiClient, date: IsoDate) {
  return api.get<ArrearsRow[]>(`/arrears?date=${encodeURIComponent(date)}`)
}

/** The late bills of one apartment: each has only its own month's costs, with the penalties at that date. */
export function getApartmentArrears(api: ApiClient, apartmentId: Id, date: IsoDate) {
  return api.get<BillItem[]>(`/arrears/${apartmentId}?date=${encodeURIComponent(date)}`)
}

/**
 * Administrator only. Pays the whole total printed on the newest unpaid bill; the older ones become paid too.
 * 409 "This bill is already paid."
 */
export function recordCashPayment(api: ApiClient, input: CashPaymentInput) {
  return api.post<Payment>('/payments/cash', input)
}
