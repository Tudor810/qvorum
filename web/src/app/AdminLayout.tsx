import { strings } from '@qvorum/shared'
import { NavLink } from 'react-router'
import { AssociationOutlet, AssociationSelector, AssociationsProvider } from '../features/associations'
import { useAuth } from '../features/auth'
import { LiveNotification, NotificationsProvider, UnreadBadge } from '../features/notifications'

// The administrator's menu. One line per page: to add a page, add a line here and a route in routes.ts.
// end: highlighted only on exactly this address, because every other one also starts with /admin.
const NAV = [
  { to: '/admin', label: strings.adminNav.overview, end: true },
  { to: '/admin/apartments', label: strings.adminNav.apartments },
  { to: '/admin/announcements', label: strings.adminNav.announcements },
  { to: '/admin/votes', label: strings.adminNav.votes },
  { to: '/admin/issues', label: strings.adminNav.issues },
  { to: '/admin/invoices', label: strings.adminNav.invoices },
  { to: '/admin/arrears', label: strings.adminNav.arrears },
  { to: '/admin/statistics', label: strings.adminNav.statistics },
  { to: '/admin/exports', label: strings.adminNav.exports },
  { to: '/admin/calendar', label: strings.adminNav.calendar },
  { to: '/admin/notifications', label: strings.adminNav.notifications },
  { to: '/admin/associations', label: strings.adminNav.associations },
  { to: '/admin/profile', label: strings.adminNav.profile },
  { to: '/admin/users', label: strings.adminNav.users}
]

// Frame of every administrator page: like the resident's, with the association selector in the header.
export function AdminLayout() {
  return (
    <AssociationsProvider>
      <NotificationsProvider>
        <AdminShell />
      </NotificationsProvider>
    </AssociationsProvider>
  )
}

function AdminShell() {
  const { user, logout } = useAuth()

  return (
    <div className="shell">
      <header className="app-header">
        <span className="app-header-brand">{strings.app.name}</span>
        <AssociationSelector />
        <div className="row">
          <span className="app-header-user text-sm text-muted">
            {user?.firstName} {user?.lastName}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void logout()}>
            {strings.auth.logOut}
          </button>
        </div>
      </header>

      <div className="shell-body">
        <nav className="side-nav" aria-label={strings.adminNav.label}>
          <ul>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className="nav-link">
                  {item.label}
                  {item.to === '/admin/notifications' && <UnreadBadge />}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className="container stack shell-main">
          <AssociationOutlet />
        </main>
      </div>
      <LiveNotification />
    </div>
  )
}
