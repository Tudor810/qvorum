// UC10 – the report form's rules (contract: description required; photo optional, JPEG or PNG up to 5 MB).
import { ISSUE_CATEGORIES, type IssueCategory } from '../constants'
import { strings } from '../strings'
import type { FieldErrors } from '../types'
import { photoError, type PhotoInfo } from './photo'

const t = strings.issues

/** Photo is a File in the browser; on the phone, the photo taken with the camera. */
export interface ReportValues<Photo extends PhotoInfo = PhotoInfo> {
  /** '' until one is chosen */
  category: IssueCategory | ''
  description: string
  photo: Photo | null
}

export type ReportErrors = FieldErrors<ReportValues>

export function validateReport(values: ReportValues): ReportErrors {
  const errors: ReportErrors = {}
  if (!ISSUE_CATEGORIES.includes(values.category as IssueCategory)) errors.category = t.categoryRequired
  if (!values.description.trim()) errors.description = t.descriptionRequired
  const photo = photoError(values.photo)
  if (photo) errors.photo = photo
  return errors
}
