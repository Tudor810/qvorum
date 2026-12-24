// Runs against the app's own mock handlers (src/mocks/meters.ts); only GET /auth/me is faked here.
import { strings, type User } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.meters

function logInAs(user: User) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
}

describe('MetersPage', () => {
  it('lists the meters with their last reading and consumption', async () => {
    logInAs(resident)
    renderRoutes(routes, '/meters')
    const items = within(await screen.findByRole('list', { name: t.title })).getAllByRole('listitem')

    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent(t.types.COLD_WATER)
    expect(items[0]).toHaveTextContent('227.9 m³')
    expect(items[0]).toHaveTextContent('November 2026')
    expect(items[2]).toHaveTextContent('1,610.35 m³')
    expect(within(items[1]).getByRole('link', { name: `${t.submitFor}: ${t.types.HOT_WATER}` })).toHaveAttribute(
      'href',
      '/meters/202',
    )
  })

  it('explains that an account without an apartment has no meters', async () => {
    logInAs({ ...resident, apartmentId: null })
    renderRoutes(routes, '/meters')
    expect(await screen.findByText(t.noApartment)).toBeInTheDocument()
  })
})
