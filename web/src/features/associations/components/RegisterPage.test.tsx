import { strings } from '@qvorum/shared'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'
import { AuthProvider } from '../../auth'

const t = strings.associations
const r = strings.register
const p = strings.profile

async function fill(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) {
    const input = screen.getByLabelText(label)
    await userEvent.clear(input)
    await userEvent.type(input, value)
  }
}

const VALID = {
  [p.firstName]: 'Maria',
  [p.lastName]: 'Pop',
  [p.email]: 'maria@example.test',
  [p.phone]: '0722 123 456',
  [r.password]: 'Better123',
  [r.confirmPassword]: 'Better123',
  [t.name]: 'Bloc A1',
  [t.address]: 'Str. Lunga 3',
  [t.fiscalCode]: '1122334',
  [t.iban]: 'RO49AAAA1B31007593840000',
  [t.staircase(1)]: 'A',
}
const submit = () => userEvent.click(screen.getByRole('button', { name: r.submit }))

describe('registration (UC11)', () => {
  it('is reached from the login page and checks the form, moving to the first error', async () => {
    renderRoutes(routes, '/login')
    await userEvent.click(screen.getByRole('link', { name: r.createAccount }))
    await submit()

    expect(screen.getByText(t.nameRequired)).toBeInTheDocument()
    expect(screen.getByText(t.staircaseRequired)).toBeInTheDocument()
    expect(screen.getByLabelText(p.firstName)).toHaveFocus()
  })

  it('creates the account, activates it from the link and opens the new association', async () => {
    const { router } = renderRoutes(routes, '/register')
    await fill(VALID)
    await submit()

    expect(await screen.findByRole('heading', { name: r.checkEmail })).toBeInTheDocument()
    const link = /\/verify-email\?token=[\w-]+/.exec(screen.getByRole('status').textContent ?? '')?.[0]
    expect(tokenStore.get()).toBeNull()

    await router.navigate(link ?? '')
    expect(await screen.findByRole('heading', { name: 'Bloc A1' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin')
    expect(screen.getByText('Maria Pop')).toBeInTheDocument()

    // The link works only once.
    await router.navigate(link ?? '')
    expect(await screen.findByRole('alert')).toHaveTextContent('The link is invalid or has expired.')
  })

  it('shows that the email or the fiscal code is already registered', async () => {
    renderRoutes(routes, '/register')
    await fill({ ...VALID, [p.email]: 'admin@qvorum.test' })
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('This email is already registered.')

    await fill({ [p.email]: 'maria@example.test', [t.fiscalCode]: 'RO12345678' })
    await submit()
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('This fiscal code is already registered.'))
  })

  it('explains an incomplete link without asking the server', async () => {
    renderRoutes(routes, '/verify-email')
    expect(await screen.findByRole('alert')).toHaveTextContent(r.missingToken)
  })

  it('sends the one-time token once, also in strict mode', async () => {
    let requests = 0
    server.use(
      http.post('*/auth/verify-email', () => {
        requests++
        return HttpResponse.json({ message: 'The link is invalid or has expired.' }, { status: 400 })
      }),
    )
    render(
      <StrictMode>
        <AuthProvider>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/verify-email?token=x'] })} />
        </AuthProvider>
      </StrictMode>,
    )
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(requests).toBe(1)
  })
})
