import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from './AppLayout'
import { AuthLayout } from './AuthLayout'
import { ResidentLayout } from './ResidentLayout'
import { ChangePasswordForm, GuestOnly, HomeRedirect, LoginForm, RequireAuth } from '../features/auth'
import { BillPage, BillsPage, PaymentsPage, PayPage, ReceiptPage } from '../features/bills'
import { DashboardPage } from '../features/dashboard'
import { HomePage } from '../features/home'
import { MeterPage, MetersPage } from '../features/meters'
import { IssuePage, IssuesPage, ReportIssuePage } from '../features/issues'
import { AnnouncementPage, NoticeBoardPage } from '../features/notice-board'
import { NotificationsPage } from '../features/notifications'
import { OccupantsPage } from '../features/occupants'
import { ProfilePage } from '../features/profile'
import { VotePage, VotesPage } from '../features/votes'

// The route tree on its own, so tests can render the real app routes in a memory router.
export const routes: RouteObject[] = [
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
          { path: '/notice-board', Component: NoticeBoardPage },
          { path: '/notice-board/:id', Component: AnnouncementPage },
          { path: '/bills', Component: BillsPage },
          { path: '/bills/payments', Component: PaymentsPage },
          { path: '/bills/payments/:id', Component: ReceiptPage },
          { path: '/bills/:month', Component: BillPage },
          { path: '/bills/:month/pay', Component: PayPage },
          { path: '/meters', Component: MetersPage },
          { path: '/meters/:id', Component: MeterPage },
          { path: '/occupants', Component: OccupantsPage },
          { path: '/votes', Component: VotesPage },
          { path: '/votes/:id', Component: VotePage },
          { path: '/issues', Component: IssuesPage },
          { path: '/issues/new', Component: ReportIssuePage },
          { path: '/issues/:id', Component: IssuePage },
          { path: '/notifications', Component: NotificationsPage },
          { path: '/profile', Component: ProfilePage },
        ],
      },
    ],
  },
  { path: '/', Component: HomeRedirect },
  { path: '*', Component: HomeRedirect },
]

export const router = createBrowserRouter(routes)
