// Renders pages the way the app does: inside <AuthProvider>, with a router that starts at `path`.
// Pass the routes the test needs (usually the app's own), so redirects and guards behave as in the app.
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router'
import { AuthProvider } from '../features/auth'

export function renderRoutes(routes: RouteObject[], path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const result = render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  )
  return { ...result, router }
}
