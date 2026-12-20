// Runs against the app's own mock handlers (src/mocks/issues.ts); only GET /auth/me is faked here.
import { strings } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.issues

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

describe('IssuePage', () => {
  it('shows the issue, the company and the whole status history', async () => {
    renderRoutes(routes, '/issues/102')

    expect(await screen.findByRole('heading', { name: t.categories.PLUMBING })).toBeInTheDocument()
    expect(screen.getByText(/AquaFix Instal SRL/)).toBeInTheDocument()
    const history = within(screen.getByRole('region', { name: t.history })).getAllByRole('listitem')
    expect(history).toHaveLength(2)
    expect(history[1]).toHaveTextContent(t.statuses.IN_PROGRESS)
    expect(history[1]).toHaveTextContent('AquaFix will come on Monday')
  })

  it('does not show the "sent" message when opened from the list', async () => {
    renderRoutes(routes, '/issues/101')
    expect(await screen.findByRole('heading', { name: t.categories.ELECTRICAL })).toBeInTheDocument()
    expect(screen.queryByText(t.sent)).not.toBeInTheDocument()
  })

  it('says the issue was not found (404)', async () => {
    renderRoutes(routes, '/issues/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })

  it("shows the server message for another apartment's issue (403)", async () => {
    renderRoutes(routes, '/issues/998')
    expect(await screen.findByRole('alert')).toHaveTextContent('only see the issues of your apartment')
  })
})
