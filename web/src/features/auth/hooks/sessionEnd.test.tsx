// Contract §1.6: a 401 means "go to the login screen", unless the session is in fact still valid.
import { strings } from '@qvorum/shared'
import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const unauthorized = () => HttpResponse.json({ message: 'Your session has ended.' }, { status: 401 })

it('sends the user to the login page when the session ended', async () => {
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(resident), { once: true }),
    http.get('*/auth/me', unauthorized),
    http.get('*/votes', unauthorized),
  )
  // The specific once-handler answers the start of the session; every later check says it ended.
  renderRoutes(routes, '/votes')
  expect(await screen.findByRole('button', { name: strings.auth.logIn })).toBeInTheDocument()
  expect(tokenStore.get()).toBeNull()
})

it('keeps the user logged in when only that request was refused', async () => {
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(resident)),
    http.get('*/votes', unauthorized),
  )
  renderRoutes(routes, '/votes')
  expect(await screen.findByRole('alert')).toHaveTextContent('Your session has ended.')
  expect(tokenStore.get()).toBe('jwt-1')
})
