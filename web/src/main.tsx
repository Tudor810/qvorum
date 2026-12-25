import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import './assets/global.css'
import { router } from './app/routes'
import { AuthProvider } from './features/auth'
import { applyTheme } from './lib/theme'


if (import.meta.env.DEV && import.meta.env.VITE_API_MOCKS === 'true') {
  const { network } = await import('virtual:msw')
  const { browserHandlers } = await import('./mocks/handlers')
  network.configure({ handlers: browserHandlers, onUnhandledFrame: 'bypass' })   // unmatched → real server
  await network.enable()
}

applyTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)
