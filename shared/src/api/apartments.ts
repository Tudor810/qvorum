// Endpoint functions for apartments and their meters (UC12); the paths match docs/api-contract.md.
// All of them work on the selected association (X-Association-Id).
import type { Apartment, ApartmentInput, Id } from '../types'
import type { ApiClient } from './client'

export function getApartments(api: ApiClient) {
  return api.get<Apartment[]>('/apartments')
}

/** Fails with 409 if the number or a meter serial is already used. */
export function createApartment(api: ApiClient, input: ApartmentInput) {
  return api.post<Apartment>('/apartments', input)
}

export function updateApartment(api: ApiClient, id: Id, input: ApartmentInput) {
  return api.put<Apartment>(`/apartments/${id}`, input)
}

/** Fails with 409 if the apartment has payments, bills or an account. */
export function deleteApartment(api: ApiClient, id: Id) {
  return api.delete<void>(`/apartments/${id}`)
}
