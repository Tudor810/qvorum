// Model: binds the shared endpoint functions to this app's API client.
import {
  changeUserCredentials,
  createUser,
  deleteUser,
  getApartments,
  getUsers,
  updateUser,
  type Id,
  type UserCredentialsInput,
  type UserInput,
  type UserUpdate,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function usersRequest() {
  return getUsers(api)
}

/** A user has only the id of the apartment; the list gives its number, and which apartments are free. */
export function apartmentsRequest() {
  return getApartments(api)
}

export function createUserRequest(input: UserInput) {
  return createUser(api, input)
}

export function updateUserRequest(id: Id, input: UserUpdate) {
  return updateUser(api, id, input)
}

export function changeUserCredentialsRequest(id: Id, input: UserCredentialsInput) {
  return changeUserCredentials(api, id, input)
}

export function deleteUserRequest(id: Id) {
  return deleteUser(api, id)
}