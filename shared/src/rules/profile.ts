// UC2 – the rules of the two profile forms, checked before anything is sent (the server checks them again).
import { strings } from '../strings'
import type { CredentialsInput, FieldErrors, ProfileInput } from '../types'
import { isEmail, isPhone, isStrongPassword } from '../validation'

// What the forms hold while the user types (strings only; converted before sending).

export interface DetailsValues {
  firstName: string
  lastName: string
  phone: string
}

export interface CredentialsValues {
  currentPassword: string
  newEmail: string
  newPassword: string
  confirmPassword: string
}

const t = strings.profile

export function validateDetails(values: DetailsValues): FieldErrors<DetailsValues> {
  const errors: FieldErrors<DetailsValues> = {}
  if (!values.firstName.trim()) errors.firstName = t.firstNameRequired
  if (!values.lastName.trim()) errors.lastName = t.lastNameRequired
  if (!isPhone(values.phone.trim())) errors.phone = t.phoneInvalid
  return errors
}

/** The request body, without spaces around the values. */
export function toProfileInput(values: DetailsValues): ProfileInput {
  return {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    phone: values.phone.trim(),
  }
}

export function validateCredentials(values: CredentialsValues, currentEmail: string): FieldErrors<CredentialsValues> {
  const errors: FieldErrors<CredentialsValues> = {}
  const newEmail = values.newEmail.trim()

  if (!values.currentPassword) errors.currentPassword = t.currentRequired
  if (!newEmail && !values.newPassword) {
    errors.newEmail = t.nothingToChange
    return errors
  }
  if (newEmail && !isEmail(newEmail)) errors.newEmail = t.emailInvalid
  else if (newEmail && newEmail.toLowerCase() === currentEmail.toLowerCase()) errors.newEmail = t.emailSame

  if (values.newPassword) {
    if (!isStrongPassword(values.newPassword)) errors.newPassword = t.passwordWeak
    else if (values.newPassword === values.currentPassword) errors.newPassword = t.passwordSame
    if (values.confirmPassword !== values.newPassword) errors.confirmPassword = t.passwordMismatch
  }
  return errors
}

/** The request body: null for what the user does not change. */
export function toCredentialsInput(values: CredentialsValues): CredentialsInput {
  return {
    currentPassword: values.currentPassword,
    newEmail: values.newEmail.trim() || null,
    newPassword: values.newPassword || null,
  }
}
