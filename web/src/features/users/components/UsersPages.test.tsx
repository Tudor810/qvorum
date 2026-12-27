// The server has the /users endpoints, so there is no mock file: each test says what the server answers.
import { strings, type User } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.users
const p = strings.profile
const ana: User = { ...resident, phone: '0722123456' }

/** The body of the last POST or PUT. */
let sent: unknown

beforeEach(() => {
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/users', () => HttpResponse.json([ana])),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const type = async (label: string, value: string) => {
  await userEvent.clear(await screen.findByLabelText(label))
  await userEvent.type(screen.getByLabelText(label), value)
}

describe('users (UC13)', () => {
  it('lists the users with their role and apartment', async () => {
    renderRoutes(routes, '/admin/users')
    const row = (await screen.findByRole('rowheader', { name: 'Ana Popescu' })).closest('tr') as HTMLElement
    expect(within(row).getByText(t.roles.RESIDENT)).toBeInTheDocument()
    expect(within(row).getByText('1')).toBeInTheDocument()
    expect(within(row).getByText('resident@qvorum.test')).toBeInTheDocument()
  })

  it('checks the form, then creates a resident', async () => {
    server.use(
      http.post('*/users', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ ...ana, id: 9, firstName: 'Dan', lastName: 'Pop' }, { status: 201 })
      }),
    )
    renderRoutes(routes, '/admin/users/new')
    await click(t.add)
    expect(screen.getByText(t.apartmentRequired)).toBeInTheDocument()
    expect(screen.getByLabelText(p.firstName)).toHaveFocus()

    await type(p.firstName, ' Dan ')
    await type(p.lastName, 'Pop')
    await type(p.email, 'dan@example.test')
    await type(p.phone, '0733123456')
    const apartment = screen.getByLabelText(t.apartment)
    // Apartment 1 has an account, so it is not offered; 4 is free.
    expect(within(apartment).queryByRole('option', { name: '1 (staircase A)' })).not.toBeInTheDocument()
    await userEvent.selectOptions(apartment, '4 (staircase B)')
    await click(t.add)

    expect(await screen.findByText(t.created('Dan Pop'))).toBeInTheDocument()
    expect(sent).toEqual({
      firstName: 'Dan',
      lastName: 'Pop',
      email: 'dan@example.test',
      phone: '0733123456',
      role: 'RESIDENT',
      apartmentId: 3,
    })
  })

  it('creates a president without an apartment, and shows the server’s refusal (409)', async () => {
    const message = 'The association already has a president.'
    server.use(
      http.post('*/users', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ message }, { status: 409 })
      }),
    )
    renderRoutes(routes, '/admin/users/new')
    await type(p.firstName, 'Dan')
    await type(p.lastName, 'Pop')
    await type(p.email, 'dan@example.test')
    await type(p.phone, '0733123456')
    await userEvent.selectOptions(screen.getByLabelText(t.role), t.roles.PRESIDENT)
    await click(t.add)

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(sent).toMatchObject({ role: 'PRESIDENT', apartmentId: null })
  })

  it('edits the details', async () => {
    server.use(
      http.put('*/users/:id', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ ...ana, firstName: 'Anca' })
      }),
    )
    renderRoutes(routes, `/admin/users/${ana.id}/edit`)
    await type(p.firstName, 'Anca')
    await click(strings.common.save)

    expect(await screen.findByText(t.saved('Anca Popescu'))).toBeInTheDocument()
    expect(sent).toEqual({ firstName: 'Anca', lastName: 'Popescu', phone: '0722123456', apartmentId: 2 })
  })

  it('changes the email and resets the password', async () => {
    server.use(
      http.put('*/users/:id/credentials', async ({ request }) => {
        sent = await request.json()
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderRoutes(routes, `/admin/users/${ana.id}/edit`)
    await click(t.changeCredentials)
    expect(screen.getByText(t.nothingToChange)).toBeInTheDocument()

    await type(t.newEmail, 'ana@example.test')
    await userEvent.click(screen.getByLabelText(t.resetPassword))
    await click(t.changeCredentials)
    expect(await screen.findByText(t.notified(true))).toBeInTheDocument()
    expect(screen.getByText('ana@example.test')).toBeInTheDocument()
    expect(sent).toEqual({ newEmail: 'ana@example.test', resetPassword: true })
  })

  it('deletes after confirming', async () => {
    server.use(http.delete('*/users/:id', () => new HttpResponse(null, { status: 204 })))
    renderRoutes(routes, '/admin/users')
    await click(t.deleteFor('Ana Popescu'))
    await click(strings.common.delete)
    expect(await screen.findByText(t.deleted('Ana Popescu'))).toBeInTheDocument()
    expect(screen.queryByRole('rowheader', { name: 'Ana Popescu' })).not.toBeInTheDocument()
  })
})
