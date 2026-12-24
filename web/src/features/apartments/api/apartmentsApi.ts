// Model: binds the shared endpoint functions to this app's API client.
import {
  createApartment,
  deleteApartment,
  getApartments,
  updateApartment,
  type ApartmentInput,
  type Id,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function apartmentsRequest() {
  return getApartments(api)
}

export function createApartmentRequest(input: ApartmentInput) {
  return createApartment(api, input)
}

export function updateApartmentRequest(id: Id, input: ApartmentInput) {
  return updateApartment(api, id, input)
}

export function deleteApartmentRequest(id: Id) {
  return deleteApartment(api, id)
}
