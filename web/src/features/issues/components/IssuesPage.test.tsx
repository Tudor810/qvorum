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

describe('IssuesPage', () => {
  it('lists my issues newest first, with their status and the assigned company', async () => {
    renderRoutes(routes, '/issues')
    const items = within(await screen.findByRole('list', { name: t.myIssues })).getAllByRole('listitem')

    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent(t.categories.ELEVATOR)
    expect(items[0]).toHaveTextContent(t.statuses.NEW)
    expect(items[1]).toHaveTextContent(t.statuses.IN_PROGRESS)
    expect(items[1]).toHaveTextContent('AquaFix Instal SRL')
    expect(items[2]).toHaveTextContent(t.statuses.RESOLVED)
  })

  it('offers to report an issue', async () => {
    renderRoutes(routes, '/issues')
    expect(await screen.findByRole('link', { name: t.report })).toHaveAttribute('href', '/issues/new')
  })

  it('says so when there are no issues', async () => {
    server.use(http.get('*/issues', () => HttpResponse.json([])))
    renderRoutes(routes, '/issues')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
  })
})
