import { strings, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { connectionsOf, notify } from '../../../mocks/notifications'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.home
const nav = strings.residentNav

function openHome(user: User = resident) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
  return renderRoutes(routes, '/home')
}

const card = async (name: string) => within(await screen.findByRole('region', { name }))

describe('HomePage', () => {
  it('greets the resident inside the resident layout, with Home selected in the menu', async () => {
    openHome()

    expect(await screen.findByRole('heading', { name: nav.home })).toBeInTheDocument()
    expect(screen.getByText(t.welcome(resident.firstName))).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: nav.label })
    expect(menu.querySelector('a.active')).toHaveTextContent(nav.home)
  })

  it('shows what needs attention in each area', async () => {
    openHome()

    const bills = await card(nav.bills)
    expect(await bills.findByText('RON 975.17')).toBeInTheDocument()
    expect(await (await card(nav.meters)).findAllByRole('listitem')).toHaveLength(3)
    const votes = await card(nav.votes)
    expect(await votes.findByText(t.votesToCast(2))).toBeInTheDocument()
    expect(votes.queryByRole('link', { name: 'Video surveillance at the entrance' })).not.toBeInTheDocument()
    expect(await (await card(nav.noticeBoard)).findByText(t.unreadNotices(2))).toBeInTheDocument()
    const issues = await card(nav.issues)
    expect(await issues.findByText(strings.issues.statuses.IN_PROGRESS)).toBeInTheDocument()
    expect(issues.queryByText(strings.issues.statuses.RESOLVED)).not.toBeInTheDocument()
  })

  it('opens the payment of the newest unpaid bill', async () => {
    const { router } = openHome()

    await userEvent.click(await screen.findByRole('link', { name: strings.pay.payFor('November 2026') }))
    expect(router.state.location.pathname).toBe('/bills/2026-11/pay')
  })

  it('says so when nothing is waiting', async () => {
    server.use(
      ...['*/apartments/:id/bills', '*/apartments/:id/meters', '*/votes', '*/announcements', '*/issues'].map(
        (path) => http.get(path, () => HttpResponse.json([])),
      ),
    )
    openHome()

    expect(await screen.findByText(strings.bills.empty)).toBeInTheDocument()
    expect(await screen.findByText(strings.meters.empty)).toBeInTheDocument()
    expect(await screen.findByText(t.noVotesToCast)).toBeInTheDocument()
    expect(await screen.findByText(t.noUnreadNotices)).toBeInTheDocument()
    expect(await screen.findByText(t.noOpenIssues)).toBeInTheDocument()
  })

  it('shows an error only on the card that failed', async () => {
    server.use(http.get('*/votes', () => HttpResponse.json({ message: 'Broken' }, { status: 500 })))
    openHome()

    expect(await (await card(nav.votes)).findByRole('alert')).toBeInTheDocument()
    expect(await (await card(nav.bills)).findByText('RON 975.17')).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  it('explains the missing data of an account without an apartment', async () => {
    openHome({ ...resident, apartmentId: null })

    expect(await screen.findByText(strings.bills.noApartment)).toBeInTheDocument()
    expect(screen.getByText(strings.meters.noApartment)).toBeInTheDocument()
    expect(await screen.findByText(t.noVotesToCast)).toBeInTheDocument()
  })

  it('loads the cards again when a live notification arrives', async () => {
    openHome()
    expect(await screen.findByText(t.votesToCast(2))).toBeInTheDocument()
    await waitFor(() => expect(connectionsOf(resident.id)).toBeTruthy())

    server.use(http.get('*/votes', () => HttpResponse.json([])))
    notify(resident.id, { type: 'NEW_VOTE', title: 'A vote', message: 'Changed', referenceId: 5 })
    expect(await screen.findByText(t.noVotesToCast)).toBeInTheDocument()
  })
})
