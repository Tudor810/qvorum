import { ROLES, type User } from '@qvorum/shared';

/** The part of the app a person can use right now. Exactly one at a time (see app/_layout.tsx). */
export type Area = 'login' | 'changePassword' | 'webOnly' | 'resident';

/**
 * The temporary password must be changed before anything else. The mobile app is only for residents
 * (contract §1.3): an administrator, or a president without an apartment, is sent to the web app.
 */
export function areaFor(user: User | null): Area {
  if (!user) return 'login';
  if (user.mustChangePassword) return 'changePassword';
  return user.roles.includes(ROLES.RESIDENT) ? 'resident' : 'webOnly';
}
