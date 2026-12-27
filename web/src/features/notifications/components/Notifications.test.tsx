// UC4 inside the resident layout: list, badge and live banner. The app's own mocks answer, and the live
// messages go through the real STOMP client (src/mocks/notifications.ts). Only GET /auth/me is faked.
import { DISCONNECTED_BY_ADMIN, SESSION_ENDED, strings, type AppNotification } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { connectionsOf, disconnect, notify } from '../../../mocks/notifications'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.notifications

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

const items = async () => within(await screen.findByRole('list', { name: t.title })).getAllByRole('listitem')
const connected = () => waitFor(() => expect(connectionsOf(resident.id)).toBe(1), { timeout: 3000 })

describe('NotificationsPage', () => {
  it('lists the notifications with the unread ones marked, and counts them in the menu', async () => {
    renderRoutes(routes, '/notifications')
    const list = await items()
    expect(list).toHaveLength(4)
    expect(list[0]).toHaveTextContent(t.unread)
    expect(list[2]).not.toHaveTextContent(t.unread)
    expect(screen.getByLabelText(t.unreadCount(2))).toBeInTheDocument()
  })

  it('opens the item and marks its notification as read', async () => {
    renderRoutes(routes, '/notifications')
    await items()
    await userEvent.click(screen.getByRole('link', { name: 'New vote: Repainting the staircase' }))
    expect(await screen.findByRole('heading', { name: 'Repainting the staircase' })).toBeInTheDocument()
    expect(screen.getByLabelText(t.unreadCount(1))).toBeInTheDocument()
  })

  it('stays unread when the server refuses', async () => {
    server.use(http.put('*/notifications/4/read', () => HttpResponse.json({ message: 'x' }, { status: 404 })))
    renderRoutes(routes, '/notifications')
    await items()
    await userEvent.click(screen.getByRole('link', { name: 'New vote: Repainting the staircase' }))
    expect(await screen.findByLabelText(t.unreadCount(2))).toBeInTheDocument()
  })

  it('marks all as read', async () => {
    renderRoutes(routes, '/notifications')
    await userEvent.click(await screen.findByRole('button', { name: t.markAllRead }))
    await waitFor(() => expect(screen.queryByRole('button', { name: t.markAllRead })).not.toBeInTheDocument())
    expect(screen.queryByText(t.unread)).not.toBeInTheDocument()
  })

  it('shows the empty list and a server error', async () => {
    server.use(http.get('*/notifications', () => HttpResponse.json([])))
    const empty = renderRoutes(routes, '/notifications')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
    empty.unmount()

    server.use(http.get('*/notifications', () => HttpResponse.json({ message: 'Broken.' }, { status: 500 })))
    renderRoutes(routes, '/notifications')
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken.')
  })
})

describe('live notifications', () => {
  it('shows a banner on any page, updates the badge, and opens the item', async () => {
    renderRoutes(routes, '/home')
    await connected()
    expect(await screen.findByLabelText(t.unreadCount(2))).toBeInTheDocument()

    notify(resident.id, { type: 'ISSUE_UPDATE', title: 'Repair planned', message: 'Tomorrow.', referenceId: 103 })
    const banner = within(screen.getByRole('status', { name: t.live }))
    expect(await banner.findByText('Repair planned')).toBeInTheDocument()
    expect(screen.getByLabelText(t.unreadCount(3))).toBeInTheDocument()

    await userEvent.click(banner.getByRole('link', { name: t.open }))
    expect(await screen.findByRole('heading', { name: strings.issues.categories.ELEVATOR })).toBeInTheDocument()
    expect(banner.queryByText('Repair planned')).not.toBeInTheDocument()
    expect(screen.getByLabelText(t.unreadCount(2))).toBeInTheDocument()
  })

  it('can be dismissed and then stays unread', async () => {
    renderRoutes(routes, '/home')
    await connected()
    notify(resident.id, { type: 'NEW_VOTE', title: 'A vote', message: 'Vote now.', referenceId: 5 })
    await userEvent.click(await screen.findByRole('button', { name: t.dismiss }))
    expect(screen.queryByText('A vote')).not.toBeInTheDocument()
    expect(await screen.findByLabelText(t.unreadCount(3))).toBeInTheDocument()
  })

  it.each([
    ['the administrator of the system closes the session', DISCONNECTED_BY_ADMIN],
    ['the session ends elsewhere, e.g. the password was changed', SESSION_ENDED],
  ])('goes to the login page when %s', async (_, code) => {
    renderRoutes(routes, '/home')
    await connected()
    server.use(http.get('*/auth/me', () => HttpResponse.json({ message: 'Closed.' }, { status: 401 })))
    disconnect(resident.id, code)
    expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })

  it('disconnects when the user leaves', async () => {
    const page = renderRoutes(routes, '/home')
    await connected()
    page.unmount()
    await waitFor(() => expect(connectionsOf(resident.id)).toBe(0))
  })
})

describe('the administrator’s notifications', () => {
  const newIssue: AppNotification = {
    id: 9,
    type: 'ISSUE_UPDATE',
    title: 'New issue report from apartment 1',
    message: 'The lift is stuck.',
    referenceId: 103,
    createdAt: '2026-12-26T09:00:00Z',
    read: false,
  }

  beforeEach(() => {
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(administrator)),
      http.get('*/notifications', () => HttpResponse.json([newIssue])),
    )
  })

  it('counts them in the menu, and opens the administrator’s page of the issue', async () => {
    server.use(http.put('*/notifications/9/read', () => new HttpResponse(null, { status: 204 })))
    const { router } = renderRoutes(routes, '/admin')
    expect(await screen.findByLabelText(t.unreadCount(1))).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: new RegExp(strings.adminNav.notifications) }))

    const [item] = await items()
    expect(item).toHaveTextContent(newIssue.title)
    await userEvent.click(within(item).getByRole('link', { name: newIssue.title }))
    expect(router.state.location.pathname).toBe('/admin/issues/103')
    expect(screen.queryByLabelText(t.unreadCount(1))).not.toBeInTheDocument()
  })

  it('shows a live one on any page', async () => {
    renderRoutes(routes, '/admin/votes')
    await waitFor(() => expect(connectionsOf(administrator.id)).toBe(1), { timeout: 3000 })
    const title = 'Vote result approved'
    notify(administrator.id, { type: 'APPROVAL_RESULT', title, message: 'Roof repair', referenceId: 1 })
    const banner = within(screen.getByRole('status', { name: t.live }))
    expect(await banner.findByText(title)).toBeInTheDocument()
    expect(banner.queryByRole('link')).not.toBeInTheDocument()
    expect(await screen.findByLabelText(t.unreadCount(2))).toBeInTheDocument()
  })
})
