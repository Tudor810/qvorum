import type { AnnouncementType } from '@qvorum/shared'

/** What the form holds while the administrator types. */
export interface AnnouncementValues {
  title: string
  content: string
  type: AnnouncementType
  /** "2026-12-28", or '' when there is no date. */
  eventDate: string
  /** Used only when editing. */
  askToConfirmAgain: boolean
}

export type AnnouncementErrors = Partial<Record<keyof AnnouncementValues, string>>
