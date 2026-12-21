// View: Stripe's own card form (Payment Element). The card details go from its iframe straight to Stripe.
import { formatMoney, strings, type OnlinePayment } from '@qvorum/shared'
import { Elements, ElementsConsumer, PaymentElement } from '@stripe/react-stripe-js'
import { useState } from 'react'
import { useCardSubmit, useStripe } from '../hooks/useStripeCard'
import { stripeAppearance } from '../utils/stripe'
import { LoadState } from './LoadState'

const t = strings.pay

interface StripeCardFormProps {
  started: OnlinePayment
  onDone: (cardError: string | null) => void
}

export function StripeCardForm({ started, onDone }: StripeCardFormProps) {
  const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || undefined
  const { stripe, failed } = useStripe(publishableKey)
  const { sending, error, submit } = useCardSubmit(onDone)
  const [ready, setReady] = useState(false)
  const [formFailed, setFormFailed] = useState(false)

  if (!publishableKey) return <LoadState loading={false} error={t.notConfigured} />
  if (failed || formFailed) return <LoadState loading={false} error={t.cardFormFailed} />
  if (!stripe) return <LoadState loading error={null} />

  return (
    <Elements
      stripe={stripe}
      options={{ clientSecret: started.clientSecret, appearance: stripeAppearance(), locale: 'en' }}
    >
      <ElementsConsumer>
        {({ elements }) => (
          <form
            className="card stack"
            aria-labelledby="card-title"
            onSubmit={(e) => {
              e.preventDefault()
              if (elements && !sending) void submit(stripe, elements)
            }}
          >
            <h3 id="card-title">{t.cardTitle}</h3>
            <p className="text-sm text-muted">{t.cardHint}</p>
            <PaymentElement onReady={() => setReady(true)} onLoadError={() => setFormFailed(true)} />
            <LoadState loading={!ready} error={error} />
            <div className="row">
              <button type="submit" className="btn btn-primary" disabled={!ready || sending}>
                {t.payAmount(formatMoney(started.amount))}
              </button>
            </div>
          </form>
        )}
      </ElementsConsumer>
    </Elements>
  )
}
