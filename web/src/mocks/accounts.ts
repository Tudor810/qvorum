// Administrator accounts registered through the mocks (UC11). The real server does not know them, so the
// mocks also answer for their login and session. Kept in localStorage, because opening the activation link
// loads the page again. No password is stored: these accounts log in with any password.
import type { Association, User } from '@qvorum/shared'

export interface MockAccount {
  user: User
  /** The association entered at registration. */
  association: Association
  active: boolean
}

const STORAGE_KEY = 'qvorum.mock.accounts'
const SESSION_PREFIX = 'mock-session-'

export function mockAccounts(): MockAccount[] {
  return JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '[]') as MockAccount[]
}

export function saveMockAccount(account: MockAccount) {
  const others = mockAccounts().filter((a) => a.user.id !== account.user.id)
  globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...others, account]))
}

export const mockSessionToken = (account: MockAccount) => `${SESSION_PREFIX}${account.user.id}`

/** The registered account a request belongs to, or null when it has a real server token (or none). */
export function mockAccountOf(request: Request): MockAccount | null {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
  if (!token.startsWith(SESSION_PREFIX)) return null
  return mockAccounts().find((a) => a.active && mockSessionToken(a) === token) ?? null
}
