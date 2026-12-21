// UC8 with the payment simulator, against the app's own mocks (src/mocks/payments.ts); GET /auth/me is faked.
import { strings } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.pay

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

async function openCardStep() {
  renderRoutes(routes, '/bills/2026-11/pay')
  await click(t.continue)
  await screen.findByRole('region', { name: t.simulatorTitle })
}

describe('PayPage', () => {
  it('pays the bill, opens the receipt, and the older unpaid bills are paid too', async () => {
    renderRoutes(routes, '/bills/2026-11/pay')
    expect(await screen.findByText(/975\.17/)).toBeInTheDocument()
    expect(screen.getByText(t.coversOlder)).toBeInTheDocument()
    await click(t.continue)
    await click(t.simulatorApprove)

    expect(await screen.findByText(/Payment successful/)).toHaveTextContent('975.17')
    await userEvent.click(screen.getByRole('link', { name: t.viewReceipt }))
    expect(await screen.findByRole('table', { name: strings.payments.receipt })).toHaveTextContent('975.17')

    await userEvent.click(screen.getByRole('link', { name: strings.residentNav.bills }))
    const list = await screen.findByRole('list', { name: strings.bills.list })
    expect(within(list).getAllByText(strings.bills.statuses.PAID)).toHaveLength(4)
  })

  it('shows a declined card and allows another try', async () => {
    await openCardStep()
    await click(t.simulatorDecline)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(t.simulatorDeclined)
    expect(alert).toHaveTextContent(t.failed)

    await click(t.tryAgain)
    await click(t.continue)
    await click(t.simulatorApprove)
    expect(await screen.findByText(/Payment successful/)).toBeInTheDocument()
  })

  it('offers only a new check while the payment is pending', async () => {
    await openCardStep()
    await click(t.simulatorPending)
    expect(await screen.findByRole('alert')).toHaveTextContent(t.pending)
    expect(screen.queryByRole('button', { name: t.tryAgain })).not.toBeInTheDocument()
  })

  it('checks again, without paying again, when the result could not be read (502)', async () => {
    let starts = 0
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/payments/online')) starts++
    })
    server.use(
      http.post('*/payments/:id/confirm', () => HttpResponse.json({ message: 'Stripe is unavailable.' }, { status: 502 }), {
        once: true,
      }),
    )
    await openCardStep()
    await click(t.simulatorApprove)
    expect(await screen.findByRole('alert')).toHaveTextContent(t.unconfirmed)
    expect(screen.queryByRole('button', { name: t.tryAgain })).not.toBeInTheDocument()

    await click(t.checkAgain)
    expect(await screen.findByText(/Payment successful/)).toBeInTheDocument()
    expect(starts).toBe(1)
    server.events.removeAllListeners()
  })

  it.each([
    [409, 'This bill is already paid.'],
    [502, 'Stripe is unavailable.'],
  ])('shows the error when the payment cannot start (%i)', async (status, message) => {
    server.use(http.post('*/payments/online', () => HttpResponse.json({ message }, { status })))
    renderRoutes(routes, '/bills/2026-11/pay')
    await click(t.continue)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    await waitFor(() => expect(screen.getByRole('button', { name: t.continue })).toBeEnabled())
  })

  it('does not offer to pay a paid bill, an older unpaid one or a missing one', async () => {
    const paid = renderRoutes(routes, '/bills/2026-08/pay')
    expect(await screen.findByText(t.alreadyPaid)).toBeInTheDocument()
    paid.unmount()

    const older = renderRoutes(routes, '/bills/2026-09/pay')
    expect(await screen.findByRole('link', { name: t.includedIn('November 2026') })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.continue })).not.toBeInTheDocument()
    older.unmount()

    renderRoutes(routes, '/bills/2027-01/pay')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.billNotFound)
  })
})
