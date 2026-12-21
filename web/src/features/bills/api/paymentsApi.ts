// Model of the online payment: our server's endpoints, and the stand-in for Stripe used with the mocks.
import { confirmOnlinePayment, startOnlinePayment, type Id } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function startPaymentRequest(billItemId: Id) {
  return startOnlinePayment(api, billItemId)
}

export function confirmPaymentRequest(paymentId: Id) {
  return confirmOnlinePayment(api, paymentId)
}

/** Only with the mocks (src/mocks/payments.ts): tells the pretend Stripe what happened to the card. */
export function simulateCardRequest(clientSecret: string, outcome: 'APPROVED' | 'DECLINED') {
  return api.post<void>('/mock-stripe/confirm', { clientSecret, outcome })
}
