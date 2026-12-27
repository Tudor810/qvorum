import { ROLES, type User } from '@qvorum/shared'

export const LOGIN_PATH = '/login'
export const CHANGE_PASSWORD_PATH = '/change-password'
export const ADMIN_HOME_PATH = '/admin'
export const PRESIDENT_HOME_PATH = '/president'
export const RESIDENT_HOME_PATH = '/home'

/**
 * Where a logged-in user belongs. The temporary password must be changed before anything else.
 * A president with an apartment also has the RESIDENT role, so the roles with their own
 * web pages are checked first. Every path returned here must have a route, otherwise the catch-all
 * route redirects back here forever.
 */
export function homePathFor(user: User): string {
  if (user.mustChangePassword) return CHANGE_PASSWORD_PATH
  if (user.roles.includes(ROLES.ADMINISTRATOR)) return ADMIN_HOME_PATH
  if (user.roles.includes(ROLES.PRESIDENT)) return PRESIDENT_HOME_PATH
  return RESIDENT_HOME_PATH
}
