import type { AccountRole } from '@qvorum/shared'

/** What the user form holds while the administrator types. */
export interface UserValues {
  firstName: string
  lastName: string
  email: string
  phone: string
  role: AccountRole
  /** The value of the <select>: always text, '' when nothing is chosen. */
  apartmentId: string
}

export type UserErrors = Partial<Record<keyof UserValues, string>>