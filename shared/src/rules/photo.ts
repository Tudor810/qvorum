// The rules for photos to upload (UC5, UC10), with their messages.
import { strings } from '../strings'
import { photoProblem } from '../validation'

/** What the rules need to know about a chosen photo; a browser's File has these too. */
export interface PhotoInfo {
  /** e.g. "image/jpeg" */
  type: string
  /** bytes */
  size: number
}

/** What is wrong with the chosen photo, or null when it is fine (or there is none). */
export function photoError(photo: PhotoInfo | null): string | null {
  if (!photo) return null
  const problem = photoProblem(photo)
  return problem === 'TYPE' ? strings.issues.photoType : problem === 'SIZE' ? strings.issues.photoTooLarge : null
}
