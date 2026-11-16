import { createBrowserRouter } from 'react-router'
import { AppLayout } from './AppLayout'
import { AuthLayout } from './AuthLayout'
import { ChangePasswordForm, GuestOnly, HomeRedirect, LoginForm, RequireAuth } from '../features/auth'
import { DashboardPage } from '../features/dashboard'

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
    ],
  },
  { path: '/', Component: HomeRedirect },
  { path: '*', Component: HomeRedirect },
])
