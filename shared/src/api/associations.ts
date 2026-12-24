// Endpoint functions for the administrator's account and associations (UC11); the paths match docs/api-contract.md.
import type { Association, AssociationInput, AssociationUpdate, AuthResponse, Id, RegisterInput } from '../types'
import type { ApiClient } from './client'

/** Creates an inactive account; the server emails a link to activate it. Fails with 409 for a known email or fiscal code. */
export function registerAdministrator(api: ApiClient, input: RegisterInput) {
  return api.post<{ message: string }>('/auth/register', input)
}

/** token: from the email link. Activates the account and logs in. */
export function verifyEmail(api: ApiClient, token: string) {
  return api.post<AuthResponse>('/auth/verify-email', { token })
}

/** The associations the logged-in administrator manages. */
export function getAssociations(api: ApiClient) {
  return api.get<Association[]>('/associations')
}

export function createAssociation(api: ApiClient, input: AssociationInput) {
  return api.post<Association>('/associations', input)
}

/** Fails with 409 when a removed staircase still has apartments. */
export function updateAssociation(api: ApiClient, id: Id, input: AssociationUpdate) {
  return api.put<Association>(`/associations/${id}`, input)
}
