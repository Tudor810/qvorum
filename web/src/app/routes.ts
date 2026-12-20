import { createBrowserRouter } from 'react-router'
import { AppLayout } from './AppLayout'
import { AuthLayout } from './AuthLayout'
import { ResidentLayout } from './ResidentLayout'
import { ChangePasswordForm, GuestOnly, HomeRedirect, LoginForm, RequireAuth } from '../features/auth'
import { DashboardPage } from '../features/dashboard'
export { HomePage } from './components/HomePage'

export const router = createBrowserRouter([
  // Only for visitors who are not logged in.
  {
    Component: GuestOnly,
    children: [{ Component: AuthLayout, children: [{ path: '/login', Component: LoginForm }] }],
  },
  // Only for logged-in users; a temporary password keeps them on /change-password.
  {
    Component: RequireAuth,
    children: [
      { Component: AuthLayout, children: [{ path: '/change-password', Component: ChangePasswordForm }] },
      { Component: AppLayout, children: [{ path: '/dashboard', Component: DashboardPage }] },
      // Resident pages: the menu on the side, the page in the middle.
      {
        Component: ResidentLayout,
        children: [
          { path: '/home', Component: HomePage },
          // { path: '/notice-board', Component: NoticeBoardPage }, ... one line per page
        ],
      },
    ],
  },
  { path: '/', Component: HomeRedirect },
  { path: '*', Component: HomeRedirect },
])