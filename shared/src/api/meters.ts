// UC5 – Submit meter readings (docs/api-contract.md).
import type { Id, Meter, MeterReading, ReadingInput } from '../types'
import type { ApiClient } from './client'

/** The apartment's meters with their last reading. 403 another apartment · 404 not found. */
export function getApartmentMeters(api: ApiClient, apartmentId: Id) {
  return api.get<Meter[]>(`/apartments/${apartmentId}/meters`)
}

/** All readings of one meter. 404 not found. */
export function getMeterReadings(api: ApiClient, meterId: Id) {
  return api.get<MeterReading[]>(`/meters/${meterId}/readings`)
}

/**
 * Sends this month's reading as multipart/form-data. 400 "The reading cannot be lower than the previous
 * one." · 409 "The reading period is closed." · 413 photo over 5 MB.
 */
export function submitReading(api: ApiClient, meterId: Id, { value, photo }: ReadingInput) {
  const form = new FormData()
  form.append('value', String(value))
  // The React Native shape is accepted by its FormData, but not by the DOM typings.
  form.append('photo', photo as Blob)
  return api.postForm<MeterReading>(`/meters/${meterId}/readings`, form)
}
