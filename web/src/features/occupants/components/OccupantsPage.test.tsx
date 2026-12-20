// Runs against the app's own mock handlers (src/mocks/occupancy.ts); only GET /auth/me is faked here.
import { strings, type User } from '@qvorum/shared'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.occupants

function logInAs(user: User) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
}

async function openPage() {
  renderRoutes(routes, '/occupants')
  const current = within(await screen.findByRole('region', { name: t.current }))
  const form = within(screen.getByRole('form', { name: t.formTitle }))
  const declare = async (occupants: string, month: string) => {
    const user = userEvent.setup()
    await user.clear(form.getByLabelText(t.count))
    if (occupants) await user.type(form.getByLabelText(t.count), occupants)
    // jsdom cannot type into a month input; set its value directly.
    fireEvent.change(form.getByLabelText(t.validFrom), { target: { value: month } })
    await user.click(form.getByRole('button', { name: t.submit }))
  }
  return { current, form, declare }
}

describe('OccupantsPage', () => {
  it('shows the current declaration and fills the form with it', async () => {
    logInAs(resident)
    const { current, form } = await openPage()
    expect(current.getByText(t.people(3))).toBeInTheDocument()
    expect(current.getByText(/since September 2026/)).toBeInTheDocument()
    expect(form.getByLabelText(t.count)).toHaveValue(3)
  })

  it('saves a new declaration and shows it as the current one', async () => {
    logInAs(resident)
    const { current, form, declare } = await openPage()
    await declare('4', '2027-01')

    expect(await form.findByText(t.saved)).toBeInTheDocument()
    expect(current.getByText(t.people(4))).toBeInTheDocument()
    expect(current.getByText(/since January 2027/)).toBeInTheDocument()
  })

  it('accepts 0 occupants', async () => {
    logInAs(resident)
    const { current, form, declare } = await openPage()
    await declare('0', '2027-02')
    expect(await form.findByText(t.saved)).toBeInTheDocument()
    expect(current.getByText(t.people(0))).toBeInTheDocument()
  })

  it('refuses a month that is already billed (409), next to the month', async () => {
    logInAs(resident)
    const { current, form, declare } = await openPage()
    await declare('2', '2026-10')

    expect(await form.findByText('This month is already billed.')).toBeInTheDocument()
    expect(form.getByLabelText(t.validFrom)).toHaveAttribute('aria-invalid', 'true')
    expect(current.getByText(t.people(3))).toBeInTheDocument()
  })

  it('checks the number before sending', async () => {
    logInAs(resident)
    const { form, declare } = await openPage()
    await declare('', '2027-01')
    expect(form.getByText(t.countRequired)).toBeInTheDocument()
  })

  it('lets the first declaration be made when there is none yet (404)', async () => {
    logInAs(resident)
    server.use(http.get('*/apartments/:id/occupancy', () => HttpResponse.json({ message: 'Not found.' }, { status: 404 })))
    const { current, form } = await openPage()
    expect(current.getByText(t.none)).toBeInTheDocument()
    expect(form.getByLabelText(t.count)).toHaveValue(null)
  })

  it('explains that an account without an apartment has nothing to declare', async () => {
    logInAs({ ...resident, apartmentId: null })
    renderRoutes(routes, '/occupants')
    expect(await screen.findByText(t.noApartment)).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: t.formTitle })).not.toBeInTheDocument()
  })
})
