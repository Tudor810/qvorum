// Model: binds the shared announcement endpoints to this app's API client.
import { confirmAnnouncementRead, getAnnouncement, getAnnouncements, type AnnouncementType, type Id } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function announcementsRequest(type?: AnnouncementType) {
  return getAnnouncements(api, type)
}

export function announcementRequest(id: Id) {
  return getAnnouncement(api, id)
}

export function confirmReadRequest(id: Id) {
  return confirmAnnouncementRead(api, id)
}
