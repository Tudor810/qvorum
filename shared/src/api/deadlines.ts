// UC18 – Manage administrative deadline calendar (docs/api-contract.md).
import type { Deadline, DeadlineInput, Id, IsoDate } from '../types'
import type { ApiClient } from './client'

/** The deadlines due from one day to another, both included, the earliest first. */
export function getDeadlines(api: ApiClient, from: IsoDate, to: IsoDate) {
  return api.get<Deadline[]>(`/deadlines?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
}

/** Fails with 400 when the date is not in the future. */
export function addDeadline(api: ApiClient, input: DeadlineInput) {
  return api.post<Deadline>('/deadlines', input)
}

/** A past date is accepted only when it does not change. */
export function updateDeadline(api: ApiClient, id: Id, input: DeadlineInput) {
  return api.put<Deadline>(`/deadlines/${id}`, input)
}

export function deleteDeadline(api: ApiClient, id: Id) {
  return api.delete<void>(`/deadlines/${id}`)
}
