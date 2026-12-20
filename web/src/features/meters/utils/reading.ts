// Reading values: what the resident types, how it is checked, and how values are shown.
import { photoProblem, strings } from '@qvorum/shared'

const t = strings.meters

export interface ReadingValues {
  /** As typed: "123.456" or, as on Romanian keyboards, "123,456". */
  value: string
  photo: File | null
}

export type ReadingErrors = Partial<Record<keyof ReadingValues, string>>

/** The typed value as a number (comma or dot as decimal separator), or null when it is not a valid reading. */
export function parseReading(text: string): number | null {
  const normalized = text.trim().replace(',', '.')
  return /^\d+(\.\d{1,3})?$/.test(normalized) ? Number(normalized) : null
}

export function photoError(photo: File | null): string | null {
  if (!photo) return null
  const problem = photoProblem(photo)
  return problem === 'TYPE' ? strings.issues.photoType : problem === 'SIZE' ? strings.issues.photoTooLarge : null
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
