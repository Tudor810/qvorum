// ViewModel of the online payment (UC8): start it on the server → card step (Stripe) → ask the server for
// the real result. Whatever the card step says, only the server's answer decides if the bill is paid.
import { errorMessage, type OnlinePayment, type Payment } from '@qvorum/shared'
import { useState } from 'react'
import { confirmPaymentRequest, startPaymentRequest } from '../api/paymentsApi'

export type PaymentStep =
  | { name: 'review' }
  | { name: 'card'; started: OnlinePayment }
  | { name: 'confirming' }
  /** The result is not known (no answer, or still processing): the only way on is to check again. */
  | { name: 'unconfirmed'; paymentId: number; cardError: string | null; error: string | null }
  | { name: 'succeeded'; payment: Payment }
  | { name: 'failed'; cardError: string | null }

export function usePayment() {
  const [step, setStep] = useState<PaymentStep>({ name: 'review' })
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start(billItemId: number) {
    setStarting(true)
    setError(null)
    try {
      setStep({ name: 'card', started: await startPaymentRequest(billItemId) })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setStarting(false)
    }
  }

  /** After the card step, or to check again. cardError: why Stripe refused the card, if it did. */
  async function confirm(paymentId: number, cardError: string | null) {
    setStep({ name: 'confirming' })
    try {
      const payment = await confirmPaymentRequest(paymentId)
      if (payment.status === 'SUCCEEDED') setStep({ name: 'succeeded', payment })
      else if (payment.status === 'FAILED') setStep({ name: 'failed', cardError })
      else setStep({ name: 'unconfirmed', paymentId, cardError, error: null })
    } catch (err) {
      setStep({ name: 'unconfirmed', paymentId, cardError, error: errorMessage(err) })
    }
  }

  function tryAgain() {
    setError(null)
    setStep({ name: 'review' })
  }

  return { step, starting, error, start, confirm, tryAgain }
}
