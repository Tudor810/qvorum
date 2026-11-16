// Model: binds the shared endpoint functions to this app's API client.
import { changePassword, getCurrentUser, login, logout } from '@qvorum/shared'
import { api } from '../../../lib/api'
import type { LoginCredentials } from '../types'

export function loginRequest({ email, password }: LoginCredentials) {
  return login(api, email, password)
}

export function logoutRequest() {
  return logout(api)
}

export function currentUserRequest() {
  return getCurrentUser(api)
}

export function changePasswordRequest(currentPassword: string, newPassword: string) {
  return changePassword(api, currentPassword, newPassword)
}
