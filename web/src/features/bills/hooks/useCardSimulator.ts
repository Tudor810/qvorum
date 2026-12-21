// ViewModel of the payment simulator, which replaces Stripe's card form while the app runs on mocks.
import { errorMessage, strings } from '@qvorum/shared'
import { useState } from 'react'
import { simulateCardRequest } from '../api/paymentsApi'

export function useCardSimulator(clientSecret: string, onDone: (cardError: string | null) => void) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function answer(outcome: 'APPROVED' | 'DECLINED') {
    setSending(true)
    setError(null)
    try {
      await simulateCardRequest(clientSecret, outcome)
      onDone(outcome === 'DECLINED' ? strings.pay.simulatorDeclined : null)
    } catch (err) {
      setError(errorMessage(err))
      setSending(false)
    }
  }

  return { sending, error, answer }
}
