// The list and details come from the UC3 mock (src/mocks/announcements.ts). The server has the other endpoints,
// so each test says what they answer.
import { strings, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.announcements
const HOT_WATER = 'Hot water shut-off on Monday' // id 6 in the mock
const dan: User = { ...resident, id: 9, firstName: 'Dan', lastName: 'Pop', apartmentId: 3 }
const president: User = { ...resident, id: 3, firstName: 'Elena', roles: ['PRESIDENT'], apartmentId: null }

/** The body of the last POST or PUT. */
let sent: unknown

beforeEach(() => {
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/users', () => HttpResponse.json([president, resident, dan])),
    http.get('*/announcements/:id/reads', () =>
      HttpResponse.json({
        totalResidents: 2,
        reads: [{ userId: resident.id, name: 'Ana Popescu', apartmentNumber: '1', readAt: '2026-12-20T08:00:00Z' }],
      }),
    ),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('announcements (UC14)', () => {
  it('lists them, and deletes one after confirming', async () => {
    server.use(http.delete('*/announcements/6', () => new HttpResponse(null, { status: 204 })))
    renderRoutes(routes, '/admin/announcements')
    const row = (await screen.findByRole('rowheader', { name: HOT_WATER })).closest('tr') as HTMLElement
    expect(within(row).getByText('4')).toBeInTheDocument()

    await click(t.deleteFor(HOT_WATER))
    await click(strings.common.delete)
    expect(await screen.findByText(t.deleted(HOT_WATER))).toBeInTheDocument()
    expect(screen.queryByRole('rowheader', { name: HOT_WATER })).not.toBeInTheDocument()
  })

  it('keeps the announcement and shows why when the deletion fails', async () => {
    const message = 'Announcement not found.'
    server.use(http.delete('*/announcements/6', () => HttpResponse.json({ message }, { status: 404 })))
    renderRoutes(routes, '/admin/announcements')
    await click(t.deleteFor(HOT_WATER))
    await click(strings.common.delete)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('rowheader', { name: HOT_WATER })).toBeInTheDocument()
  })

  it('shows who confirmed reading and which residents have not', async () => {
    renderRoutes(routes, '/admin/announcements/6')
    expect(await screen.findByText(t.readsCount(1, 2))).toBeInTheDocument()
    expect(screen.getByRole('list', { name: t.confirmed })).toHaveTextContent(t.resident('Ana Popescu', '1'))
    // Dan lives in the apartment with id 3, number 4. The president without an apartment is not a resident.
    const missing = within(screen.getByRole('list', { name: t.notConfirmed })).getAllByRole('listitem')
    expect(missing.map((li) => li.textContent)).toEqual([t.resident('Dan Pop', '4')])
  })

  it('checks the form, then publishes and shows the announcement', async () => {
    server.use(
      http.post('*/announcements', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ id: 6 }, { status: 201 })
      }),
    )
    renderRoutes(routes, '/admin/announcements/new')
    await click(t.publish)
    expect(screen.getByText(t.titleRequired)).toBeInTheDocument()
    expect(screen.getByText(t.contentRequired)).toBeInTheDocument()
    expect(screen.getByLabelText(t.name)).toHaveFocus()
    expect(screen.queryByLabelText(t.askToConfirmAgain)).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText(t.name), ' Water ')
    await userEvent.type(screen.getByLabelText(t.content), 'No water on Monday.')
    await userEvent.selectOptions(screen.getByLabelText(t.type), 'PLANNED_WORK')
    await userEvent.type(screen.getByLabelText(t.eventDate), '2027-01-11')
    await click(t.publish)

    expect(await screen.findByText(t.published)).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: HOT_WATER })).toBeInTheDocument()
    expect(sent).toEqual({
      title: 'Water',
      content: 'No water on Monday.',
      type: 'PLANNED_WORK',
      eventDate: '2027-01-11',
    })
  })

  it.each([
    [false, t.saved],
    [true, t.savedAndNotified],
  ])('edits, with "ask to confirm again" %s', async (again, message) => {
    server.use(
      http.put('*/announcements/6', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ id: 6 })
      }),
    )
    renderRoutes(routes, '/admin/announcements/6/edit')
    await waitFor(() => expect(screen.getByLabelText(t.name)).toHaveValue(HOT_WATER))
    await userEvent.clear(screen.getByLabelText(t.eventDate))
    if (again) await userEvent.click(screen.getByLabelText(t.askToConfirmAgain))
    await click(strings.common.save)

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(sent).toMatchObject({ title: HOT_WATER, eventDate: null, askToConfirmAgain: again })
  })

  it('shows the server’s error next to its field (400)', async () => {
    const title = 'Use at most 150 characters.'
    server.use(
      http.put('*/announcements/6', () =>
        HttpResponse.json({ message: 'Invalid data.', fields: { title } }, { status: 400 }),
      ),
    )
    renderRoutes(routes, '/admin/announcements/6/edit')
    await click(strings.common.save)
    expect(await screen.findByText(title)).toBeInTheDocument()
    expect(screen.getByLabelText(t.name)).toHaveFocus()
  })

  it.each(['/admin/announcements/999', '/admin/announcements/abc', '/admin/announcements/999/edit'])(
    'says %s was not found',
    async (path) => {
      renderRoutes(routes, path)
      expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
    },
  )
})
