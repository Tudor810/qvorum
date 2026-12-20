// Model: binds the shared occupancy endpoints to this app's API client.
import { declareOccupancy, getOccupancy, type Id, type OccupancyInput } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function occupancyRequest(apartmentId: Id) {
  return getOccupancy(api, apartmentId)
}

export function declareOccupancyRequest(apartmentId: Id, input: OccupancyInput) {
  return declareOccupancy(api, apartmentId, input)
}
