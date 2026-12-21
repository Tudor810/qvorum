// ViewModel of Stripe's card form: loading Stripe, and sending the card details to it.
import { strings } from '@qvorum/shared'
import type { Stripe, StripeElements } from '@stripe/stripe-js'
import { useEffect, useState } from 'react'
import { getStripe } from '../utils/stripe'

/** publishableKey undefined: card payments are not configured. */
export function useStripe(publishableKey: string | undefined) {
  const [stripe, setStripe] = useState<Stripe | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!publishableKey) return
    let cancelled = false
    getStripe(publishableKey)
      .then((loaded) => {
        if (!cancelled) setStripe(loaded)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [publishableKey])

  return { stripe, failed }
}

/** onDone gets Stripe's reason when the card was refused, or null. */
export function useCardSubmit(onDone: (cardError: string | null) => void) {
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(stripe: Stripe, elements: StripeElements) {
    setSending(true)
    setError(null)
    try {
      // 'if_required': cards never leave the page (3-D Secure opens in a window on top of it).
      const result = await stripe.confirmPayment({ elements, redirect: 'if_required' })
      if (result.error?.type === 'validation_error') {
        // Nothing was sent, e.g. an incomplete card number: stay on the form.
        setError(result.error.message ?? strings.common.genericError)
        setSending(false)
        return
      }
      onDone(result.error?.message ?? null)
    } catch {
      // Not known if the card was charged: the server asks Stripe.
      onDone(null)
    }
  }

  return { sending, error, submit }
}
