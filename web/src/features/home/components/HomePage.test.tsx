import { strings } from '@qvorum/shared'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

describe('HomePage', () => {
  it('greets the resident inside the resident layout, with Home selected in the menu', async () => {
    tokenStore.set('jwt-1')
    server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
    renderRoutes(routes, '/home')

    expect(await screen.findByRole('heading', { name: strings.residentNav.home })).toBeInTheDocument()
    expect(screen.getByText(`${strings.dashboard.welcome}, ${resident.firstName}!`)).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: strings.residentNav.label })
    expect(menu.querySelector('a.active')).toHaveTextContent(strings.residentNav.home)
  })
})
