// UC5 – reading values: what the resident types, how it is checked, and how values are shown.
import { strings } from '../strings'
import type { FieldErrors } from '../types'
import { photoError, type PhotoInfo } from './photo'

const t = strings.meters

/** Photo is a File in the browser; on the phone, the photo taken with the camera. */
export interface ReadingValues<Photo extends PhotoInfo = PhotoInfo> {
  /** As typed: "123.456" or, as on Romanian keyboards, "123,456". */
  value: string
  photo: Photo | null
}

export type ReadingErrors = FieldErrors<ReadingValues>

/** The typed value as a number (comma or dot as decimal separator), or null when it is not a valid reading. */
export function parseReading(text: string): number | null {
  const normalized = text.trim().replace(',', '.')
  return /^\d+(\.\d{1,3})?$/.test(normalized) ? Number(normalized) : null
}

/** The contract requires both the value and a photo (the activity diagram: "Check the value and the photo"). */
export function validateReading({ value, photo }: ReadingValues): ReadingErrors {
  const errors: ReadingErrors = {}
  if (!value.trim()) errors.value = t.valueRequired
  else if (parseReading(value) === null) errors.value = t.valueInvalid
  if (!photo) errors.photo = t.photoRequired
  else {
    const problem = photoError(photo)
    if (problem) errors.photo = problem
  }
  return errors
}

const number = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 3 })

/** 1610.35 → "1,610.35" */
export function formatReading(value: number): string {
  return number.format(value)
}
