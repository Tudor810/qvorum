import { strings } from '@qvorum/shared'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

// A resident who logged in with a temporary password: the saved token restores the session.
beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json({ ...resident, mustChangePassword: true })))
})

async function fill(current: string, next: string, repeat = next) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText(strings.changePassword.currentPassword), current)
  await user.type(screen.getByLabelText(strings.changePassword.newPassword), next)
  await user.type(screen.getByLabelText(strings.changePassword.confirmPassword), repeat)
  await user.click(screen.getByRole('button', { name: strings.changePassword.submit }))
}

describe('ChangePasswordForm', () => {
  it('keeps a user with a temporary password on this page', async () => {
    const { router } = renderRoutes(routes, '/home')
    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'))
  })

  it('checks the rules before sending anything', async () => {
    renderRoutes(routes, '/change-password')

    await fill('Temp1234', 'short', 'other')

    expect(screen.getByText(strings.changePassword.newWeak)).toBeInTheDocument()
    expect(screen.getByText(strings.changePassword.mismatch)).toBeInTheDocument()
  })

  it('says so when the temporary password is wrong', async () => {
    server.use(http.put('*/me/password', () => new HttpResponse(null, { status: 401 })))
    renderRoutes(routes, '/change-password')

    await fill('Wrong123', 'NewPass123')

    expect(await screen.findByText(strings.changePassword.currentWrong)).toBeInTheDocument()
  })

  it('lets the user in once the password is changed', async () => {
    server.use(http.put('*/me/password', () => new HttpResponse(null, { status: 204 })))
    const { router } = renderRoutes(routes, '/change-password')

    await fill('Temp1234', 'NewPass123')

    await waitFor(() => expect(router.state.location.pathname).not.toBe('/change-password'))
  })
})
