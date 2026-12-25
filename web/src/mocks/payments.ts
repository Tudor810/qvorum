// Mocks for UC8 – Pay maintenance online (only for the tests: the server has them).
// The client secrets start with "mock_", which makes the page show the payment simulator instead of
// Stripe's card form. The simulator tells POST /mock-stripe/confirm (not in the contract; it stands in
// for Stripe) what "the bank" answered, and POST /payments/{id}/confirm reads it.
// Rule agreed for arrears: the newest unpaid bill includes the older ones, so only it can be paid, and
// paying it marks the older ones as paid too.
// To try the error paths:
//   - "Decline the card" gives a FAILED payment, "Leave it pending" a PENDING one;
//   - a bill paid meanwhile gives 409; the 502 (Stripe unavailable) is only covered by the tests.
import type { OnlinePayment, Payment } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apartmentData } from './bills'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

const secretOf = (paymentId: number) => `mock_${paymentId}`

export const paymentHandlers = [
  http.post(apiUrl('/payments/online'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const { billItemId } = (await request.json()) as { billItemId: number }
    if (user.apartmentId === null) return apiError(403, 'You can only pay the bills of your apartment.')
    const { bills, payments } = apartmentData(user.apartmentId)
    const bill = bills.find((b) => b.id === billItemId)
    if (!bill) return apiError(403, 'You can only pay the bills of your apartment.')
    if (bill.status === 'PAID') return apiError(409, 'This bill is already paid.')
    if (bills.some((b) => b.status === 'UNPAID' && b.month > bill.month)) {
      return apiError(409, 'This bill is included in a newer one.')
    }

    const payment: Payment = {
      id: user.apartmentId * 100 + payments.length + 1,
      billItemId: bill.id,
      month: bill.month,
      amount: bill.total,
      method: 'CARD',
      status: 'PENDING',
      receiptNumber: null,
      paidAt: null,
    }
    payments.unshift(payment)
    const started: OnlinePayment = {
      paymentId: payment.id,
      clientSecret: secretOf(payment.id),
      amount: payment.amount,
    }
    return HttpResponse.json(started, { status: 201 })
  }),

  // Stands in for Stripe: what happened to the card.
  http.post(apiUrl('/mock-stripe/confirm'), async ({ request }) => {
    await latency()
    const body = (await request.json()) as { clientSecret: string; outcome: 'APPROVED' | 'DECLINED' }
    mockDb.cardOutcomes.set(body.clientSecret, body.outcome)
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(apiUrl('/payments/:id/confirm'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const data = user.apartmentId === null ? null : apartmentData(user.apartmentId)
    const payment = data?.payments.find((p) => p.id === Number(params.id))
    if (!data || !payment) return apiError(404, 'Payment not found.')

    // Only a pending payment changes, so confirming twice gives the same answer.
    const outcome = mockDb.cardOutcomes.get(secretOf(payment.id))
    if (payment.status === 'PENDING' && outcome === 'DECLINED') payment.status = 'FAILED'
    if (payment.status === 'PENDING' && outcome === 'APPROVED') {
      payment.status = 'SUCCEEDED'
      payment.receiptNumber = `QV-${payment.id}`
      payment.paidAt = new Date().toISOString()
      for (const bill of data.bills) if (bill.month <= payment.month) bill.status = 'PAID'
    }
    return HttpResponse.json(payment)
  }),
]
