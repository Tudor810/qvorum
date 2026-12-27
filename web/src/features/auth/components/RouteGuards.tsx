// Route guards. They only improve navigation: the server still refuses every request from a user
// who is not logged in (401) or has not changed the temporary password yet (403).
import { ROLES } from '@qvorum/shared'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'
import { CHANGE_PASSWORD_PATH, LOGIN_PATH, homePathFor } from '../utils/routes'

/** Pages for logged-in users. A temporary password keeps the user on the change-password page. */
export function RequireAuth() {
  const { user } = useAuth()
  const { pathname } = useLocation()

  if (!user) return <Navigate to={LOGIN_PATH} replace />
  if (user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />
  }
  if (!user.mustChangePassword && pathname === CHANGE_PASSWORD_PATH) {
    return <Navigate to={homePathFor(user)} replace />
  }
  return <Outlet />
}

/** The administrator's pages; other users go to their own home page. Used inside RequireAuth. */
export function RequireAdministrator() {
  const { user } = useAuth()
  return user?.roles.includes(ROLES.ADMINISTRATOR) ? <Outlet /> : <HomeRedirect />
}

/** The president's pages; other users go to their own home page. Used inside RequireAuth. */
export function RequirePresident() {
  const { user } = useAuth()
  return user?.roles.includes(ROLES.PRESIDENT) ? <Outlet /> : <HomeRedirect />
}

/** Pages for visitors (the login page). A logged-in user is sent to where they belong. */
export function GuestOnly() {
  const { user } = useAuth()
  return user ? <Navigate to={homePathFor(user)} replace /> : <Outlet />
}

/** "/" and unknown paths: the user's home page, or the login page. */
export function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? homePathFor(user) : LOGIN_PATH} replace />
}
