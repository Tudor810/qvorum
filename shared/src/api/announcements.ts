// UC3 – View notice board and confirm reading; UC14 – Manage announcements (docs/api-contract.md).
import type { AnnouncementType } from '../constants'
import type { Announcement, AnnouncementInput, AnnouncementReads, AnnouncementUpdate, Id } from '../types'
import type { ApiClient } from './client'

/** The building's announcements, newest first; optionally only one type. */
export function getAnnouncements(api: ApiClient, type?: AnnouncementType) {
  return api.get<Announcement[]>(type ? `/announcements?type=${type}` : '/announcements')
}

/** One announcement. 404 "Announcement not found." */
export function getAnnouncement(api: ApiClient, id: Id) {
  return api.get<Announcement>(`/announcements/${id}`)
}

/** Confirms the resident read it. Calling it again keeps the first date. 404 when it does not exist. */
export function confirmAnnouncementRead(api: ApiClient, id: Id) {
  return api.post<void>(`/announcements/${id}/read`)
}

/** UC14, administrator: publishes it and notifies every resident. */
export function publishAnnouncement(api: ApiClient, input: AnnouncementInput) {
  return api.post<Announcement>('/announcements', input)
}

export function updateAnnouncement(api: ApiClient, id: Id, input: AnnouncementUpdate) {
  return api.put<Announcement>(`/announcements/${id}`, input)
}

export function deleteAnnouncement(api: ApiClient, id: Id) {
  return api.delete<void>(`/announcements/${id}`)
}

/** Who confirmed reading it (administrator, president). */
export function getAnnouncementReads(api: ApiClient, id: Id) {
  return api.get<AnnouncementReads>(`/announcements/${id}/reads`)
}
