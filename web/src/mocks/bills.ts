// Mocks for UC7 – View maintenance bill, payment history and receipts (the server does not implement them yet).
// The association is the one in the server's seed (V5): due day 20, 30 grace days, 0.2% penalty per day.
// Every apartment has published bills for September (a failed card payment, then paid late in cash),
// October (paid on time by card) and November 2026 (unpaid, with the penalty for September).
// To try the error paths:
//   - a month without a published bill (/bills/2026-12) gives 404 "The bill is not published yet.";
//   - another apartment's id (/apartments/999/bills) gives 403;
//   - the receipt of the failed payment, or of an unknown one (/bills/payments/999), gives 404.
import type { BillItem, BillLine, Payment, PaymentMethod, Receipt, User } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

const LINES: Omit<BillLine, 'amount'>[] = [
  { category: 'Cold water', splitMethod: 'CONSUMPTION' },
  { category: 'Hot water', splitMethod: 'CONSUMPTION' },
  { category: 'Waste collection', splitMethod: 'OCCUPANTS' },
  { category: 'Common area electricity', splitMethod: 'OCCUPANTS' },
  { category: 'Cleaning', splitMethod: 'SHARE' },
  { category: 'Repair fund', splitMethod: 'SHARE' },
]

/** Amounts in bani, in the order of LINES. Penalty: 316.22 × 0.2% × 8 days (grace ended on 19 November). */
const SEED: { month: string; dueDate: string; amounts: number[]; penalties: number; paid: boolean }[] = [
  { month: '2026-11', dueDate: '2026-12-20', amounts: [7062, 9810, 5400, 1875, 3250, 5000], penalties: 506, paid: false },
  { month: '2026-10', dueDate: '2026-11-20', amounts: [6996, 10050, 5400, 1790, 3250, 5000], penalties: 0, paid: true },
  { month: '2026-09', dueDate: '2026-10-20', amounts: [6732, 9600, 5400, 1640, 3250, 5000], penalties: 0, paid: true },
]

/** The apartment's bills and payments, newest first. */
function apartmentData(apartmentId: number): { bills: BillItem[]; payments: Payment[] } {
  let data = mockDb.bills.get(apartmentId)
  if (!data) {
    const bills = SEED.map((seed, i): BillItem => ({
      id: apartmentId * 100 + SEED.length - i,
      billId: SEED.length - i,
      month: seed.month,
      apartmentId,
      apartmentNumber: String(apartmentId),
      lines: LINES.map((line, k) => ({ ...line, amount: seed.amounts[k] })),
      arrears: 0,
      penalties: seed.penalties,
      total: seed.amounts.reduce((sum, amount) => sum + amount, seed.penalties),
      dueDate: seed.dueDate,
      status: seed.paid ? 'PAID' : 'UNPAID',
    }))
    const payment = (
      n: number,
      bill: BillItem,
      method: PaymentMethod,
      receiptNumber: string | null,
      paidAt: string | null,
    ): Payment => ({
      id: apartmentId * 100 + n,
      billItemId: bill.id,
      month: bill.month,
      amount: bill.total,
      method,
      status: receiptNumber ? 'SUCCEEDED' : 'FAILED',
      receiptNumber,
      paidAt,
    })
    const [, october, september] = bills
    const payments = [
      payment(3, september, 'CASH', `QV-2026-${apartmentId}03`, '2026-11-27T10:15:00Z'),
      payment(2, october, 'CARD', `QV-2026-${apartmentId}02`, '2026-11-18T18:42:00Z'),
      payment(1, september, 'CARD', null, null),
    ]
    mockDb.bills.set(apartmentId, (data = { bills, payments }))
  }
  return data
}

function csvOf(payments: Payment[]): string {
  const rows = payments.map((p) =>
    [p.month, (p.amount / 100).toFixed(2), p.method, p.status, p.receiptNumber ?? '', p.paidAt ?? ''].join(','),
  )
  return ['Month,Amount (RON),Method,Status,Receipt number,Paid at', ...rows].join('\r\n') + '\r\n'
}

/** The logged-in user when the apartment in the path is theirs; otherwise the error to answer with. */
async function ownerOf(request: Request, apartmentId: unknown): Promise<(User & { apartmentId: number }) | Response> {
  await latency()
  const user = await loggedInUser(request)
  if (user instanceof Response) return user
  if (user.apartmentId === null || Number(apartmentId) !== user.apartmentId) {
    return apiError(403, 'You can only see the bills of your apartment.')
  }
  return { ...user, apartmentId: user.apartmentId }
}

export const billHandlers = [
  http.get(apiUrl('/apartments/:id/bills'), async ({ request, params }) => {
    const user = await ownerOf(request, params.id)
    return user instanceof Response ? user : HttpResponse.json(apartmentData(user.apartmentId).bills)
  }),

  http.get(apiUrl('/apartments/:id/bills/:month'), async ({ request, params }) => {
    const user = await ownerOf(request, params.id)
    if (user instanceof Response) return user
    const bill = apartmentData(user.apartmentId).bills.find((b) => b.month === params.month)
    return bill ? HttpResponse.json(bill) : apiError(404, 'The bill is not published yet.')
  }),

  http.get(apiUrl('/apartments/:id/payments'), async ({ request, params }) => {
    const user = await ownerOf(request, params.id)
    return user instanceof Response ? user : HttpResponse.json(apartmentData(user.apartmentId).payments)
  }),

  http.get(apiUrl('/apartments/:id/payments/export'), async ({ request, params }) => {
    const user = await ownerOf(request, params.id)
    if (user instanceof Response) return user
    return new HttpResponse(csvOf(apartmentData(user.apartmentId).payments), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8' },
    })
  }),

  http.get(apiUrl('/payments/:id/receipt'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const { payments } = user.apartmentId === null ? { payments: [] } : apartmentData(user.apartmentId)
    const payment = payments.find((p) => p.id === Number(params.id))
    if (!payment || !payment.receiptNumber || !payment.paidAt) return apiError(404, 'Receipt not found.')
    const receipt: Receipt = {
      receiptNumber: payment.receiptNumber,
      associationName: 'Asociatia de Proprietari Bloc M3',
      fiscalCode: 'RO12345678',
      apartmentNumber: String(user.apartmentId),
      payerName: `${user.firstName} ${user.lastName}`,
      month: payment.month,
      amount: payment.amount,
      method: payment.method,
      paidAt: payment.paidAt,
    }
    return HttpResponse.json(receipt)
  }),
]
