// The user form's rules and conversions. Pure functions: no React, no requests.
import { isEmail, isPhone, strings, type Apartment, type User, type UserInput, type UserUpdate } from '@qvorum/shared'
import type { UserErrors, UserValues } from '../types'

const t = strings.users

export const fullName = (user: Pick<User, 'firstName' | 'lastName'>) => `${user.firstName} ${user.lastName}`

/** The form for an existing user, or an empty one for a new resident. */
export function toValues(user?: User): UserValues {
  return {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    role: user?.roles.includes('PRESIDENT') ? 'PRESIDENT' : 'RESIDENT',
    apartmentId: user?.apartmentId ? String(user.apartmentId) : '',
  }
}

export function validateUser(values: UserValues): UserErrors {
  const errors: UserErrors = {}
  if (!values.firstName.trim()) errors.firstName = t.firstNameRequired
  if (!values.lastName.trim()) errors.lastName = t.lastNameRequired
  if (!isEmail(values.email.trim())) errors.email = t.emailInvalid
  if (!isPhone(values.phone.trim())) errors.phone = t.phoneInvalid
  // The president may live elsewhere; a resident always has an apartment.
  if (values.role === 'RESIDENT' && !values.apartmentId) errors.apartmentId = t.apartmentRequired
  return errors
}

/** PUT body. */
export function toUpdate(values: UserValues): UserUpdate {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    phone: values.phone.trim(),
    apartmentId: values.apartmentId ? Number(values.apartmentId) : null,
  }
}

/** POST body: the same, plus what cannot be changed later in this form. */
export function toInput(values: UserValues): UserInput {
  return { ...toUpdate(values), email: values.email.trim(), role: values.role }
}

/** The apartments to choose from: the ones without an account, and the user's own. */
export function availableApartments(apartments: Apartment[], user?: User): Apartment[] {
  return apartments.filter((a) => a.residentName === null || a.id === user?.apartmentId)
}