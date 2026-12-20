// UC2 – Manage own profile (docs/api-contract.md). Every role may call these.
import type { CredentialsInput, ProfileInput, User } from '../types'
import type { ApiClient } from './client'

/** The logged-in user's profile. */
export function getMe(api: ApiClient) {
  return api.get<User>('/me')
}

/** Saves name and phone; returns the updated user. 400 with `fields` when invalid. */
export function updateMe(api: ApiClient, input: ProfileInput) {
  return api.put<User>('/me', input)
}

/**
 * Changes the email and/or the password. 401 wrong current password · 409 email already used ·
 * 502 the email/SMS confirmation failed (nothing was changed).
 */
export function changeCredentials(api: ApiClient, input: CredentialsInput) {
  return api.put<void>('/me/credentials', input)
}
