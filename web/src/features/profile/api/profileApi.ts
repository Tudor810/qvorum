// Model: binds the shared /me endpoint functions to this app's API client.
import { changeCredentials, getMe, updateMe, type CredentialsInput, type ProfileInput } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function profileRequest() {
  return getMe(api)
}

export function updateProfileRequest(input: ProfileInput) {
  return updateMe(api, input)
}

export function changeCredentialsRequest(input: CredentialsInput) {
  return changeCredentials(api, input)
}
