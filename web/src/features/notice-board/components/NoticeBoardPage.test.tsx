// Runs against the app's own mock handlers (src/mocks/announcements.ts); only GET /auth/me is faked here.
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

const t = strings.noticeBoard

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

async function items() {
  const list = await screen.findByRole('list', { name: t.title })
  return within(list).getAllByRole('listitem')
}

describe('NoticeBoardPage', () => {
  it('lists the announcements newest first and marks the unread ones', async () => {
    renderRoutes(routes, '/notice-board')
    const all = await items()

    expect(all).toHaveLength(6)
    expect(within(all[0]).getByRole('link')).toHaveTextContent('Hot water shut-off on Monday')
    expect(within(all[0]).getByText(t.unread)).toBeInTheDocument()
    expect(within(all[5]).queryByText(t.unread)).not.toBeInTheDocument()
  })

  it('filters by type and keeps the filter in the address', async () => {
    const { router } = renderRoutes(routes, '/notice-board')
    await items()

    await userEvent.setup().click(screen.getByRole('button', { name: t.types.PLANNED_WORK }))

    expect(router.state.location.search).toBe('?type=PLANNED_WORK')
    expect(screen.getByRole('button', { name: t.types.PLANNED_WORK })).toHaveAttribute('aria-pressed', 'true')
    const planned = await items()
    expect(planned).toHaveLength(2)
    for (const item of planned) expect(item).toHaveTextContent(t.typeBadge.PLANNED_WORK)
  })

  it('opens with the filter from the address', async () => {
    renderRoutes(routes, '/notice-board?type=BUILDING_CHANGE')
    expect(await items()).toHaveLength(2)
  })

  it('says so when nothing is posted', async () => {
    server.use(http.get('*/announcements', () => HttpResponse.json([])))
    renderRoutes(routes, '/notice-board')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
  })

  it('shows the server message when the list cannot be loaded', async () => {
    server.use(http.get('*/announcements', () => HttpResponse.json({ message: 'Server stopped.' }, { status: 503 })))
    renderRoutes(routes, '/notice-board')
    expect(await screen.findByRole('alert')).toHaveTextContent('Server stopped.')
  })
})
