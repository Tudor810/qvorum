import { ROLES, strings } from '@qvorum/shared'
import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../features/auth'
import { LiveNotification, NotificationsProvider, UnreadBadge } from '../features/notifications'

// The resident's menu. One line per page: to add a page, add a line here and a route in routes.ts.
const RESIDENT_NAV = [
  { to: '/home', label: strings.residentNav.home },
  { to: '/notice-board', label: strings.residentNav.noticeBoard },
  { to: '/bills', label: strings.residentNav.bills },
  { to: '/meters', label: strings.residentNav.meters },
  { to: '/occupants', label: strings.residentNav.occupants },
  { to: '/votes', label: strings.residentNav.votes },
  { to: '/issues', label: strings.residentNav.issues },
  { to: '/notifications', label: strings.residentNav.notifications },
  { to: '/profile', label: strings.residentNav.profile },
]

// Frame of every resident page: header on top, menu on the side (bottom bar on phones),
// and the current page in the middle.
export function ResidentLayout() {
  return (
    <NotificationsProvider>
      <ResidentShell />
    </NotificationsProvider>
  )
}

function ResidentShell() {
  const { user, logout } = useAuth()
  // A president with an apartment also uses these pages: the way back to their own.
  const nav = user?.roles.includes(ROLES.PRESIDENT)
    ? [{ to: '/president', label: strings.residentNav.approvals }, ...RESIDENT_NAV]
    : RESIDENT_NAV

  return (
    <div className="shell">
      <header className="app-header">
        <span className="app-header-brand">{strings.app.name}</span>
        <div className="row">
          <span className="text-sm text-muted">
            {user?.firstName} {user?.lastName}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void logout()}>
            {strings.auth.logOut}
          </button>
        </div>
      </header>

      <div className="shell-body">
        <nav className="side-nav" aria-label={strings.residentNav.label}>
          <ul>
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className="nav-link">
                  {item.label}
                  {item.to === '/notifications' && <UnreadBadge />}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className="container stack shell-main">
          <Outlet />
        </main>
      </div>
      <LiveNotification />
    </div>
  )
}