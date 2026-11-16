import type { User } from '@qvorum/shared'

export const LOGIN_PATH = '/login'
export const CHANGE_PASSWORD_PATH = '/change-password'
export const DASHBOARD_PATH = '/dashboard'

/** Where a logged-in user belongs: the temporary password must be changed before anything else. */
export function homePathFor(user: User): string {
  return user.mustChangePassword ? CHANGE_PASSWORD_PATH : DASHBOARD_PATH
}
