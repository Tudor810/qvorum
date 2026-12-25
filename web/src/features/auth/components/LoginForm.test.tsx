import { strings } from '@qvorum/shared'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

async function logIn(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(strings.auth.email), email)
  await user.type(screen.getByLabelText(strings.auth.password), password)
  await user.click(screen.getByRole('button', { name: strings.auth.logIn }))
}

describe('LoginForm', () => {
  it('shows the field errors and sends nothing when the form is empty', async () => {
    renderRoutes(routes, '/login')
    // No handler for POST /auth/login: a request would fail the test (onUnhandledFrame: 'error').
    await userEvent.setup().click(screen.getByRole('button', { name: strings.auth.logIn }))

    expect(screen.getByText(strings.auth.emailRequired)).toBeInTheDocument()
    expect(screen.getByText(strings.auth.passwordRequired)).toBeInTheDocument()
  })

  it('saves the token and opens the resident home page after a successful login', async () => {
    server.use(http.post('*/auth/login', () => HttpResponse.json({ token: 'jwt-1', user: resident })))
    const { router } = renderRoutes(routes, '/login')

    await logIn(resident.email, 'Test1234!')

    await waitFor(() => expect(router.state.location.pathname).toBe('/home'))
    expect(tokenStore.get()).toBe('jwt-1')
  })

  it('opens the change-password page when the password is temporary', async () => {
    const user = { ...resident, mustChangePassword: true }
    server.use(http.post('*/auth/login', () => HttpResponse.json({ token: 'jwt-1', user })))
    const { router } = renderRoutes(routes, '/login')

    await logIn(user.email, 'Temp1234')

    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'))
  })

  it('opens the administrator pages for an administrator', async () => {
    const admin = { ...resident, roles: ['ADMINISTRATOR' as const], associationId: null, apartmentId: null }
    server.use(http.post('*/auth/login', () => HttpResponse.json({ token: 'jwt-1', user: admin })),
      http.get('*/auth/me', () => HttpResponse.json(admin)))
    const { router } = renderRoutes(routes, '/login')

    await logIn(admin.email, 'Test1234!')

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'))
  })

  it('tells a new administrator to confirm the email first (403)', async () => {
    const message = 'Confirm your email address first.'
    server.use(http.post('*/auth/login', () => HttpResponse.json({ message }, { status: 403 })))
    renderRoutes(routes, '/login')

    await logIn('new@example.test', 'Better123')

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('explains a wrong email or password', async () => {
    server.use(http.post('*/auth/login', () => HttpResponse.json({ message: 'Bad credentials' }, { status: 401 })))
    renderRoutes(routes, '/login')

    await logIn(resident.email, 'wrong-password')

    expect(await screen.findByRole('alert')).toHaveTextContent(strings.auth.invalidCredentials)
    expect(tokenStore.get()).toBeNull()
  })
})
