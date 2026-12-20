// UC6 – Declare number of occupants (docs/api-contract.md).
import type { Id, OccupancyDeclaration, OccupancyInput } from '../types'
import type { ApiClient } from './client'

/** The apartment's current declaration. 403 not the resident's apartment · 404 not found. */
export function getOccupancy(api: ApiClient, apartmentId: Id) {
  return api.get<OccupancyDeclaration>(`/apartments/${apartmentId}/occupancy`)
}

/** Declares a new number. 400 negative number · 409 "This month is already billed." */
export function declareOccupancy(api: ApiClient, apartmentId: Id, input: OccupancyInput) {
  return api.put<OccupancyDeclaration>(`/apartments/${apartmentId}/occupancy`, input)
}
