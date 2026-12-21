/// <reference types="vite/client" />
/// <reference types="msw/vite/client" />
interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_API_MOCKS?: string
  /** Stripe's publishable key (pk_test_...). Without it, card payments show "not set up yet". */
  readonly VITE_STRIPE_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
