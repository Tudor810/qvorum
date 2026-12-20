// Model: binds the shared meter endpoints to this app's API client.
import { getApartmentMeters, getMeterReadings, submitReading, type Id, type ReadingInput } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function metersRequest(apartmentId: Id) {
  return getApartmentMeters(api, apartmentId)
}

export function readingsRequest(meterId: Id) {
  return getMeterReadings(api, meterId)
}

export function submitReadingRequest(meterId: Id, input: ReadingInput) {
  return submitReading(api, meterId, input)
}
