// Model: binds the shared endpoint functions to this app's API client.
import {
  createAssociation,
  getAssociations,
  registerAdministrator,
  updateAssociation,
  verifyEmail,
  type AssociationInput,
  type AssociationUpdate,
  type Id,
  type RegisterInput,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function registerRequest(input: RegisterInput) {
  return registerAdministrator(api, input)
}

export function verifyEmailRequest(token: string) {
  return verifyEmail(api, token)
}

export function associationsRequest() {
  return getAssociations(api)
}

export function createAssociationRequest(input: AssociationInput) {
  return createAssociation(api, input)
}

export function updateAssociationRequest(id: Id, input: AssociationUpdate) {
  return updateAssociation(api, id, input)
}
