// Runs against the app's own mock handlers (src/mocks/me.ts); only GET /auth/me is faked here,
// because in the browser it comes from the real server.
import { strings } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.profile

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

async function openProfile() {
  renderRoutes(routes, '/profile')
  const details = await screen.findByRole('form', { name: t.detailsTitle })
  const credentials = screen.getByRole('form', { name: t.credentialsTitle })
  return { details: within(details), credentials: within(credentials), user: userEvent.setup() }
}

describe('ProfilePage – personal details', () => {
  it('shows the profile from GET /me', async () => {
    const { details } = await openProfile()
    expect(details.getByLabelText(t.firstName)).toHaveValue(resident.firstName)
    expect(details.getByLabelText(t.lastName)).toHaveValue(resident.lastName)
    expect(details.getByLabelText(t.phone)).toHaveValue('')
    expect(details.getByText(resident.email)).toBeInTheDocument()
  })

  it('saves the new name and shows it in the header too', async () => {
    const { details, user } = await openProfile()
    await user.clear(details.getByLabelText(t.firstName))
    await user.type(details.getByLabelText(t.firstName), 'Ioana')
    await user.type(details.getByLabelText(t.phone), '+40 722 123 456')
    await user.click(details.getByRole('button', { name: t.saveDetails }))

    expect(await details.findByText(t.detailsSaved)).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent(`Ioana ${resident.lastName}`)
  })

  it('requires the phone', async () => {
    const { details, user } = await openProfile() // this account has none yet
    await user.click(details.getByRole('button', { name: t.saveDetails }))

    expect(details.getByText(t.phoneInvalid)).toBeInTheDocument()
    expect(details.queryByText(t.detailsSaved)).not.toBeInTheDocument()
  })

  it('does not send an invalid phone', async () => {
    const { details, user } = await openProfile()
    await user.type(details.getByLabelText(t.phone), '12ab')
    await user.click(details.getByRole('button', { name: t.saveDetails }))

    expect(details.getByText(t.phoneInvalid)).toBeInTheDocument()
    expect(details.getByLabelText(t.phone)).toHaveAttribute('aria-invalid', 'true')
  })
})

describe('ProfilePage – email and password', () => {
  it('says so when the current password is wrong (401)', async () => {
    const { credentials, user } = await openProfile()
    await user.type(credentials.getByLabelText(t.currentPassword), 'Wrong123')
    await user.type(credentials.getByLabelText(t.newEmail), 'ana.new@qvorum.test')
    await user.click(credentials.getByRole('button', { name: t.saveCredentials }))

    expect(await credentials.findByText(t.currentWrong)).toBeInTheDocument()
  })

  it('refuses an email that belongs to another account (409)', async () => {
    const { credentials, user } = await openProfile()
    await user.type(credentials.getByLabelText(t.currentPassword), 'Test1234!')
    await user.type(credentials.getByLabelText(t.newEmail), 'admin@qvorum.test')
    await user.click(credentials.getByRole('button', { name: t.saveCredentials }))

    expect(await credentials.findByText(t.emailTaken)).toBeInTheDocument()
  })

  it('shows the server message when the confirmation could not be sent (502)', async () => {
    const { credentials, user } = await openProfile()
    await user.type(credentials.getByLabelText(t.currentPassword), 'Test1234!')
    await user.type(credentials.getByLabelText(t.newEmail), 'ana@fail.test')
    await user.click(credentials.getByRole('button', { name: t.saveCredentials }))

    expect(await credentials.findByRole('alert')).toHaveTextContent(/nothing was changed/i)
  })

  it('changes the email and the password, then empties the form', async () => {
    const { details, credentials, user } = await openProfile()
    await user.type(credentials.getByLabelText(t.currentPassword), 'Test1234!')
    await user.type(credentials.getByLabelText(t.newEmail), 'ana.new@qvorum.test')
    await user.type(credentials.getByLabelText(t.newPassword), 'NewPass123')
    await user.type(credentials.getByLabelText(t.confirmPassword), 'NewPass123')
    await user.click(credentials.getByRole('button', { name: t.saveCredentials }))

    expect(await credentials.findByText(t.credentialsSaved)).toBeInTheDocument()
    expect(credentials.getByLabelText(t.currentPassword)).toHaveValue('')
    expect(details.getByText('ana.new@qvorum.test')).toBeInTheDocument()
  })
})
