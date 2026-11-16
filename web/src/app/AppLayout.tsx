import { strings } from '@qvorum/shared'
import { Outlet } from 'react-router'
import { useAuth } from '../features/auth'

// Frame of the pages after login: a header with the app name, the user and Log out.
export function AppLayout() {
  const { user, logout } = useAuth()

  return (
    <>
      <header className="app-header">
        <span className="app-header-brand">{strings.app.name}</span>
        <div className="row">
          {user && (
            <span className="text-sm text-muted">
              {user.firstName} {user.lastName}
            </span>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void logout()}>
            {strings.auth.logOut}
          </button>
        </div>
      </header>
      <main className="container stack">
        <Outlet />
      </main>
    </>
  )
}
