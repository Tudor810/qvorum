// UC8 – Pay maintenance online (docs/api-contract.md).
import type { Id, OnlinePayment, Payment } from '../types'
import type { ApiClient } from './client'

/** Starts a card payment for the whole bill. 409 "This bill is already paid." · 502 Stripe unavailable. */
export function startOnlinePayment(api: ApiClient, billItemId: Id) {
  return api.post<OnlinePayment>('/payments/online', { billItemId })
}

/** Makes the server ask Stripe for the real result. Safe to repeat. 404 · 502 Stripe unavailable. */
export function confirmOnlinePayment(api: ApiClient, paymentId: Id) {
  return api.post<Payment>(`/payments/${paymentId}/confirm`)
}
