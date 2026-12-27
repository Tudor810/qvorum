// Model: binds the shared endpoint functions to this app's API client.
import {
  deleteAnnouncement,
  getAnnouncement,
  getAnnouncementReads,
  getAnnouncements,
  getApartments,
  getUsers,
  publishAnnouncement,
  updateAnnouncement,
  type AnnouncementInput,
  type AnnouncementUpdate,
  type Id,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function announcementsRequest() {
  return getAnnouncements(api)
}

export function announcementRequest(id: Id) {
  return getAnnouncement(api, id)
}

export function announcementReadsRequest(id: Id) {
  return getAnnouncementReads(api, id)
}

/** The association's accounts: the reads list only who confirmed, so the others come from here. */
export function usersRequest() {
  return getUsers(api)
}

/** A user has only the id of the apartment; this list gives its number. */
export function apartmentsRequest() {
  return getApartments(api)
}

export function publishAnnouncementRequest(input: AnnouncementInput) {
  return publishAnnouncement(api, input)
}

export function updateAnnouncementRequest(id: Id, input: AnnouncementUpdate) {
  return updateAnnouncement(api, id, input)
}

export function deleteAnnouncementRequest(id: Id) {
  return deleteAnnouncement(api, id)
}
