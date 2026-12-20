// The report form's rules (contract: description required; photo JPEG or PNG up to 5 MB).
import { ISSUE_CATEGORIES, PHOTO_MAX_BYTES, PHOTO_TYPES, strings, type IssueCategory } from '@qvorum/shared'

const t = strings.issues

export interface ReportValues {
  category: IssueCategory | ''
  description: string
  photo: File | null
}

export type ReportErrors = Partial<Record<keyof ReportValues, string>>

/** The photo's problem, or null when it can be sent. */
export function photoError(photo: File | null): string | null {
  if (!photo) return null
  if (!(PHOTO_TYPES as readonly string[]).includes(photo.type)) return t.photoType
  if (photo.size > PHOTO_MAX_BYTES) return t.photoTooLarge
  return null
}

export function validateReport(values: ReportValues): ReportErrors {
  const errors: ReportErrors = {}
  if (!ISSUE_CATEGORIES.includes(values.category as IssueCategory)) errors.category = t.categoryRequired
  if (!values.description.trim()) errors.description = t.descriptionRequired
  const photo = photoError(values.photo)
  if (photo) errors.photo = photo
  return errors
}
