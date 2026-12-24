// Helpers for the mock handlers.
import type {
  ApiErrorBody,
  Apartment,
  AppNotification,
  Association,
  BillItem,
  IssueReport,
  Meter,
  MeterReading,
  OccupancyDeclaration,
  Payment,
  User,
} from '@qvorum/shared'
import { delay } from 'msw'
import { HttpResponse } from 'msw/http'
import { mockAccountOf } from './accounts'

/** The full address of an endpoint, e.g. apiUrl('/me'). Exact paths, so '/me' never matches '/auth/me'. */
export function apiUrl(path: string): string {
  return `${import.meta.env.VITE_API_URL.replace(/\/+$/, '')}${path}`
}

/** A short pause in the browser, so loading states are visible; none in tests. */
export function latency() {
  return delay(import.meta.env.MODE === 'test' ? 0 : 400)
}

/** An error response with the contract's body (docs/api-contract.md, section 1.6). */
export function apiError(status: number, message: string, fields?: ApiErrorBody['fields']) {
  return HttpResponse.json<ApiErrorBody>(fields ? { message, fields } : { message }, { status })
}

/**
 * The logged-in user, asked from the REAL server (GET /auth/me is implemented there), with the
 * changes made through the mocks applied on top. Accounts registered in the mocks (UC11) are known only here. Returns an error response when there is no session.
 */
export async function loggedInUser(request: Request): Promise<User | Response> {
  const registered = mockAccountOf(request)
  if (registered) return { ...registered.user, ...mockDb.profileChanges.get(registered.user.id) }

  const response = await fetch(apiUrl('/auth/me'), {
    headers: { Authorization: request.headers.get('Authorization') ?? '' },
  })
  if (!response.ok) return apiError(response.status, 'Your session has ended. Log in again.')
  const user = (await response.json()) as User
  return { ...user, ...mockDb.profileChanges.get(user.id) }
}

/**
 * What the mocks remember while the page is open (a reload forgets it). The real server never sees it,
 * so after a reload the header and the login use the server's data again.
 */
export const mockDb = {
  /** Profile changes per user id (UC2). */
  profileChanges: new Map<number, Partial<User>>(),
  /** Passwords changed through the mocks, per user id. Everyone else has the seed password. */
  passwords: new Map<number, string>(),
  /** Announcement ids each user confirmed reading (UC3), on top of the ones read in the seed. */
  announcementReads: new Map<number, Set<number>>(),
  /** Each resident's issue reports (UC10), created from the seed on first use. */
  issues: new Map<number, IssueReport[]>(),
  /** The occupancy declaration per apartment id (UC6), once changed through the mocks. */
  occupancy: new Map<number, OccupancyDeclaration>(),
  /** Each apartment's meters and their readings (UC5), created from the seed on first use. */
  meters: new Map<number, { meters: Omit<Meter, 'lastReading'>[]; readings: MeterReading[] }>(),
  /** Each apartment's bills and payments (UC7), created from the seed on first use. */
  bills: new Map<number, { bills: BillItem[]; payments: Payment[] }>(),
  /** The option each apartment voted for: apartment id → vote id → option id (UC9). */
  ballots: new Map<number, Map<number, number>>(),
  /** Votes that were closed while the page was open (UC9). */
  closedVotes: new Set<number>(),
  /** Each user's notifications (UC4), created from the seed on first use. */
  notifications: new Map<number, AppNotification[]>(),
  /** Each administrator's associations (UC11), created from the seed on first use. */
  associations: new Map<number, Association[]>(),
  /** Each association's apartments (UC12), created from the seed on first use; their meters are in `meters`. */
  apartments: new Map<number, Omit<Apartment, 'meters'>[]>(),
  /** What the simulated card form answered, per client secret (UC8). */
  cardOutcomes: new Map<string, 'APPROVED' | 'DECLINED'>(),
}

/** The seeded resident's apartment number (V5). It is not the apartment's id, and User has only the id. */
export const APARTMENT_NUMBER = '1'

/** The password of every seeded test account (server/src/main/resources/db/migration/V2). */
export const SEED_PASSWORD = 'Test1234!'

/** Emails that already belong to an account, for the "already used" error. */
export const SEED_EMAILS = [
  'admin@qvorum.test',
  'resident@qvorum.test',
  'president@qvorum.test',
  'newresident@qvorum.test',
]

export function passwordOf(userId: number): string {
  return mockDb.passwords.get(userId) ?? SEED_PASSWORD
}
