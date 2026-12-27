import { ROLES, strings } from '@qvorum/shared'
import { NavLink, Outlet } from 'react-router'
import { ApprovalsProvider, PendingBadge } from '../features/approvals'
import { useAuth } from '../features/auth'
import { LiveNotification, NotificationsProvider, UnreadBadge } from '../features/notifications'

// The president's menu. One line per page: to add a page, add a line here and a route in routes.ts.
// end: highlighted only on exactly this address, because every other one also starts with /president.
const NAV = [
  { to: '/president', label: strings.presidentNav.approvals, end: true, Badge: PendingBadge },
  { to: '/president/decisions', label: strings.presidentNav.decisions },
  { to: '/president/apartments', label: strings.presidentNav.apartments },
  { to: '/president/issues', label: strings.presidentNav.issues },
  { to: '/president/invoices', label: strings.presidentNav.invoices },
  { to: '/president/arrears', label: strings.presidentNav.arrears },
  { to: '/president/statistics', label: strings.presidentNav.statistics },
  { to: '/president/notifications', label: strings.presidentNav.notifications, Badge: UnreadBadge },
  { to: '/president/profile', label: strings.presidentNav.profile },
]
const MY_APARTMENT = { to: '/home', label: strings.presidentNav.myApartment, end: undefined, Badge: undefined }

// Frame of the president's pages: like the resident's, with the number of requests waiting in the menu.
export function PresidentLayout() {
  return (
    <NotificationsProvider>
      <ApprovalsProvider>
        <PresidentShell />
      </ApprovalsProvider>
    </NotificationsProvider>
  )
}

function PresidentShell() {
  const { user, logout } = useAuth()
  const nav = user?.roles.includes(ROLES.RESIDENT) ? [...NAV, MY_APARTMENT] : NAV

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
        <nav className="side-nav" aria-label={strings.presidentNav.label}>
          <ul>
            {nav.map(({ to, label, end, Badge }) => (
              <li key={to}>
                <NavLink to={to} end={end} className="nav-link">
                  {label}
                  {Badge && <Badge />}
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
