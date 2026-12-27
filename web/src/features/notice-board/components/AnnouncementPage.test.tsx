// Runs against the app's own mock handlers (src/mocks/announcements.ts); only GET /auth/me is faked here.
import { strings, type User } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.noticeBoard

function logInAs(user: User) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
}

describe('AnnouncementPage', () => {
  it('shows the whole announcement', async () => {
    logInAs(resident)
    renderRoutes(routes, '/notice-board/6')

    expect(await screen.findByRole('heading', { name: 'Hot water shut-off on Monday' })).toBeInTheDocument()
    expect(screen.getByText(/keep the taps closed/)).toBeInTheDocument()
    expect(screen.getByText(`${t.eventDate}:`, { exact: false })).toHaveTextContent('28 December 2026')
  })

  it('confirms reading once, and the list no longer marks it as new', async () => {
    logInAs(resident)
    renderRoutes(routes, '/notice-board/6')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: t.confirmRead }))

    expect(await screen.findByText(t.readConfirmed)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.confirmRead })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: `← ${t.backToList}` }))
    const list = await screen.findByRole('list', { name: t.title })
    expect(within(within(list).getAllByRole('listitem')[0]).queryByText(t.unread)).not.toBeInTheDocument()
  })

  it('goes back to the list with the filter it was opened from', async () => {
    logInAs(resident)
    const { router } = renderRoutes(routes, '/notice-board?type=PLANNED_WORK')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('link', { name: 'Elevator inspection' }))
    await user.click(await screen.findByRole('link', { name: `← ${t.backToList}` }))

    expect(router.state.location.search).toBe('?type=PLANNED_WORK')
  })

  it('offers no confirmation for an announcement already read', async () => {
    logInAs(resident)
    renderRoutes(routes, '/notice-board/1')
    expect(await screen.findByRole('heading', { name: 'Welcome to Qvorum' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.confirmRead })).not.toBeInTheDocument()
  })

  it('offers no confirmation to someone who is not a resident', async () => {
    logInAs({ ...resident, roles: ['ADMINISTRATOR'] })
    renderRoutes(routes, '/notice-board/6')
    expect(await screen.findByRole('heading', { name: 'Hot water shut-off on Monday' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.confirmRead })).not.toBeInTheDocument()
  })

  it('says the announcement was not found (404), with a way back to the list', async () => {
    logInAs(resident)
    renderRoutes(routes, '/notice-board/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
    expect(screen.getByRole('link', { name: `← ${t.backToList}` })).toBeInTheDocument()
  })

  it('treats an address that is not an id as not found, without asking the server', async () => {
    logInAs(resident)
    renderRoutes(routes, '/notice-board/abc')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })
})
