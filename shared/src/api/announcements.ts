// UC3 – View notice board and confirm reading (docs/api-contract.md).
import type { AnnouncementType } from '../constants'
import type { Announcement, Id } from '../types'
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
