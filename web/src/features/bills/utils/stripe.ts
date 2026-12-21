// Stripe.js, loaded from js.stripe.com only when a card form is shown ("/pure": importing it loads nothing).
import type { Appearance, Stripe } from '@stripe/stripe-js'
import { loadStripe } from '@stripe/stripe-js/pure'

let loading: Promise<Stripe | null> | null = null

/** Loads Stripe once per page; after a failure (e.g. no connection) the next call tries again. */
export function getStripe(publishableKey: string): Promise<Stripe | null> {
  loading ??= loadStripe(publishableKey).catch((err) => {
    loading = null
    throw err
  })
  return loading
}

/** The app's colours for Stripe's form: it runs in an iframe, where our CSS does not reach. */
export function stripeAppearance(): Appearance {
  const css = getComputedStyle(document.documentElement)
  const color = (name: string) => css.getPropertyValue(name).trim() || undefined
  return {
    theme: document.documentElement.dataset.theme === 'dark' ? 'night' : 'stripe',
    variables: {
      colorPrimary: color('--color-primary'),
      colorBackground: color('--color-surface'),
      colorText: color('--color-text'),
      colorDanger: color('--color-danger'),
    },
  }
}
