// UC13 – Manage user accounts (administrator, for the selected association).
import type { Id, User, UserCredentialsInput, UserInput, UserUpdate } from '../types'
import type { ApiClient } from './client'

/** The president first, then the residents in the order of their apartments. */
export function getUsers(api: ApiClient) {
  return api.get<User[]>('/users')
}

/** The server emails a temporary password. 409: the email, the apartment or the president's place is taken. */
export function createUser(api: ApiClient, input: UserInput) {
  return api.post<User>('/users', input)
}

export function updateUser(api: ApiClient, id: Id, input: UserUpdate) {
  return api.put<User>(`/users/${id}`, input)
}

/** The user is notified by email and SMS, and their sessions end. */
export function changeUserCredentials(api: ApiClient, id: Id, input: UserCredentialsInput) {
  return api.put<void>(`/users/${id}/credentials`, input)
}

export function deleteUser(api: ApiClient, id: Id) {
  return api.delete<void>(`/users/${id}`)
}