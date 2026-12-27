import { createBrowserRouter, type RouteObject } from 'react-router'
import { AdminLayout } from './AdminLayout'
import { AppLayout } from './AppLayout'
import { AuthLayout } from './AuthLayout'
import { PresidentLayout } from './PresidentLayout'
import { ResidentLayout } from './ResidentLayout'
import { AnnouncementDetailsPage, AnnouncementFormPage, AnnouncementsPage } from '../features/announcements'
import { ApartmentFormPage, ApartmentsPage, BuildingApartmentsPage } from '../features/apartments'
import { ApprovalsPage, DecisionsPage } from '../features/approvals'
import { ApartmentArrearsPage, ArrearsPage, CashReceiptPage } from '../features/arrears'
import {
  AssociationFormPage,
  AssociationsPage,
  OverviewPage,
  RegisterPage,
  VerifyEmailPage,
} from '../features/associations'
import {
  ChangePasswordForm,
  GuestOnly,
  HomeRedirect,
  LoginForm,
  RequireAdministrator,
  RequireAuth,
  RequirePresident,
} from '../features/auth'
import { BuildingInvoicesPage, InvoiceFormPage, InvoicesPage } from '../features/billing'
import { BillPage, BillsPage, PaymentsPage, PayPage, ReceiptPage } from '../features/bills'
import { CalendarPage, DeadlineFormPage } from '../features/calendar'
import { DashboardPage } from '../features/dashboard'
import { ExportsPage } from '../features/exports'
import { HomePage } from '../features/home'
import { MeterPage, MetersPage } from '../features/meters'
import { BuildingIssuePage, BuildingIssuesPage, ManagedIssuePage, ManagedIssuesPage } from '../features/issue-management'
import { IssuePage, IssuesPage, ReportIssuePage } from '../features/issues'
import { AnnouncementPage, NoticeBoardPage } from '../features/notice-board'
import { NotificationsPage } from '../features/notifications'
import { OccupantsPage } from '../features/occupants'
import { ProfilePage } from '../features/profile'
import { StatisticsPage } from '../features/statistics'
import { ManagedVotePage, ManagedVotesPage, NewVotePage } from '../features/vote-management'
import { VotePage, VotesPage } from '../features/votes'
import { UserFormPage, UsersPage } from '../features/users'

// The route tree on its own, so tests can render the real app routes in a memory router.
export const routes: RouteObject[] = [
  // Only for visitors who are not logged in.
  {
    Component: GuestOnly,
    children: [
      {
        Component: AuthLayout,
        children: [
          { path: '/login', Component: LoginForm },
          { path: '/register', Component: RegisterPage },
        ],
      },
    ],
  },
  // From the activation email; it works whether or not somebody is logged in on this browser.
  { Component: AuthLayout, children: [{ path: '/verify-email', Component: VerifyEmailPage }] },
  // Only for logged-in users; a temporary password keeps them on /change-password.
  {
    Component: RequireAuth,
    children: [
      { Component: AuthLayout, children: [{ path: '/change-password', Component: ChangePasswordForm }] },
      { Component: AppLayout, children: [{ path: '/dashboard', Component: DashboardPage }] },
      // Administrator pages, about the association selected in the header.
      {
        Component: RequireAdministrator,
        children: [
          {
            Component: AdminLayout,
            children: [
              { path: '/admin', Component: OverviewPage },
              { path: '/admin/associations', Component: AssociationsPage },
              { path: '/admin/associations/new', Component: AssociationFormPage },
              { path: '/admin/associations/:id/edit', Component: AssociationFormPage },
              { path: '/admin/apartments', Component: ApartmentsPage },
              { path: '/admin/apartments/new', Component: ApartmentFormPage },
              { path: '/admin/apartments/:id/edit', Component: ApartmentFormPage },
              { path: '/admin/profile', Component: ProfilePage },
              { path: '/admin/users', Component: UsersPage},
              { path: '/admin/users/new', Component: UserFormPage },
              { path: '/admin/users/:id/edit', Component: UserFormPage },
              { path: '/admin/announcements', Component: AnnouncementsPage },
              { path: '/admin/announcements/new', Component: AnnouncementFormPage },
              { path: '/admin/announcements/:id', Component: AnnouncementDetailsPage },
              { path: '/admin/announcements/:id/edit', Component: AnnouncementFormPage },
              { path: '/admin/notifications', Component: NotificationsPage },
              { path: '/admin/votes', Component: ManagedVotesPage },
              { path: '/admin/votes/new', Component: NewVotePage },
              { path: '/admin/votes/:id', Component: ManagedVotePage },
              { path: '/admin/issues', Component: ManagedIssuesPage },
              { path: '/admin/issues/:id', Component: ManagedIssuePage },
              { path: '/admin/invoices', Component: InvoicesPage },
              { path: '/admin/invoices/new', Component: InvoiceFormPage },
              { path: '/admin/invoices/:id/edit', Component: InvoiceFormPage },
              { path: '/admin/arrears', Component: ArrearsPage },
              { path: '/admin/arrears/:apartmentId', Component: ApartmentArrearsPage },
              { path: '/admin/arrears/:apartmentId/receipts/:id', Component: CashReceiptPage },
              { path: '/admin/statistics', Component: StatisticsPage },
              { path: '/admin/exports', Component: ExportsPage },
              { path: '/admin/calendar', Component: CalendarPage },
              { path: '/admin/calendar/new', Component: DeadlineFormPage },
              { path: '/admin/calendar/:id/edit', Component: DeadlineFormPage },
            ],
          },
        ],
      },
      // The president's own pages. One who has an apartment also uses the resident pages.
      {
        Component: RequirePresident,
        children: [
          {
            Component: PresidentLayout,
            children: [
              { path: '/president', Component: ApprovalsPage },
              { path: '/president/decisions', Component: DecisionsPage },
              { path: '/president/apartments', Component: BuildingApartmentsPage },
              { path: '/president/issues', Component: BuildingIssuesPage },
              { path: '/president/issues/:id', Component: BuildingIssuePage },
              { path: '/president/invoices', Component: BuildingInvoicesPage },
              { path: '/president/arrears', Component: ArrearsPage },
              { path: '/president/arrears/:apartmentId', Component: ApartmentArrearsPage },
              { path: '/president/statistics', Component: StatisticsPage },
              { path: '/president/notifications', Component: NotificationsPage },
              { path: '/president/profile', Component: ProfilePage },
            ],
          },
        ],
      },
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
