// The form's rules and conversions, and who has not confirmed reading. Pure functions.
import {
  strings,
  type Announcement,
  type AnnouncementInput,
  type AnnouncementReads,
  type Apartment,
  type User,
} from '@qvorum/shared'
import type { AnnouncementErrors, AnnouncementValues } from '../types'

const t = strings.announcements

/** The form for an existing announcement, or an empty one. */
export function toValues(announcement?: Announcement): AnnouncementValues {
  return {
    title: announcement?.title ?? '',
    content: announcement?.content ?? '',
    type: announcement?.type ?? 'ANNOUNCEMENT',
    eventDate: announcement?.eventDate ?? '',
    askToConfirmAgain: false,
  }
}

export function validateAnnouncement(values: AnnouncementValues): AnnouncementErrors {
  const errors: AnnouncementErrors = {}
  if (!values.title.trim()) errors.title = t.titleRequired
  if (!values.content.trim()) errors.content = t.contentRequired
  return errors
}

export function toInput(values: AnnouncementValues): AnnouncementInput {
  return {
    title: values.title.trim(),
    content: values.content.trim(),
    type: values.type,
    eventDate: values.eventDate || null,
  }
}

/** The residents who have not confirmed, in the order of the accounts list. */
export function notConfirmed(reads: AnnouncementReads, users: User[], apartments: Apartment[]) {
  const confirmed = new Set(reads.reads.map((r) => r.userId))
  return users
    .filter((u) => u.roles.includes('RESIDENT') && !confirmed.has(u.id))
    .map((u) => ({
      userId: u.id,
      name: `${u.firstName} ${u.lastName}`,
      apartmentNumber: apartments.find((a) => a.id === u.apartmentId)?.number ?? null,
    }))
}
