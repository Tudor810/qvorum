// Our side of Stripe's card form; Stripe's own library is replaced (it loads from js.stripe.com).
import { strings } from '@qvorum/shared'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getStripe } from '../utils/stripe'
import { StripeCardForm } from './StripeCardForm'

const t = strings.pay
const elements = { fake: 'elements' }
const confirmPayment = vi.fn()

vi.mock('../utils/stripe', () => ({ getStripe: vi.fn(), stripeAppearance: () => ({}) }))
vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children }: { children: ReactNode }) => children,
  ElementsConsumer: ({ children }: { children: (value: unknown) => ReactNode }) => children({ elements }),
  PaymentElement: function FakePaymentElement({ onReady }: { onReady: () => void }) {
    useEffect(() => onReady(), []) // eslint-disable-line react-hooks/exhaustive-deps
    return <p>card fields</p>
  },
}))

const onDone = vi.fn()
const show = () =>
  render(<StripeCardForm started={{ paymentId: 7, clientSecret: 'pi_1_secret_2', amount: 97517 }} onDone={onDone} />)
const pay = async () => userEvent.click(await screen.findByRole('button', { name: /^Pay/ }))

beforeEach(() => {
  vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', 'pk_test_123')
  vi.mocked(getStripe).mockResolvedValue({ confirmPayment } as never)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('StripeCardForm', () => {
  it('sends the card to Stripe without leaving the page', async () => {
    confirmPayment.mockResolvedValue({ paymentIntent: { status: 'succeeded' } })
    show()
    await pay()
    expect(confirmPayment).toHaveBeenCalledWith({ elements, redirect: 'if_required' })
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(null))
  })

  it('stays on the form when the card details are incomplete', async () => {
    confirmPayment.mockResolvedValue({ error: { type: 'validation_error', message: 'Your card number is incomplete.' } })
    show()
    await pay()
    expect(await screen.findByRole('alert')).toHaveTextContent('Your card number is incomplete.')
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /^Pay/ })).toBeEnabled()
  })

  it("passes on Stripe's reason when the card is declined", async () => {
    confirmPayment.mockResolvedValue({ error: { type: 'card_error', message: 'Your card was declined.' } })
    show()
    await pay()
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('Your card was declined.'))
  })

  it('lets the server find out when the answer from Stripe is lost', async () => {
    confirmPayment.mockRejectedValue(new Error('connection lost'))
    show()
    await pay()
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(null))
  })

  it('says when Stripe cannot be loaded or has no key', async () => {
    vi.mocked(getStripe).mockRejectedValue(new Error('blocked'))
    const first = show()
    expect(await screen.findByRole('alert')).toHaveTextContent(t.cardFormFailed)
    first.unmount()

    vi.stubEnv('VITE_STRIPE_PUBLISHABLE_KEY', '')
    show()
    expect(screen.getByRole('alert')).toHaveTextContent(t.notConfigured)
  })
})
