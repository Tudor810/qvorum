// Input rules from docs/api-contract.md, shared by both clients. The server checks them again.
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from './constants'

/** Loose on purpose: the general shape only; the server is the real validator. */
export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

/** Passwords: at least 8 characters, with a letter and a digit (contract, UC1). */
export function isStrongPassword(value: string): boolean {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(value)
}

/** Phone numbers: an optional +, then 9 to 15 digits; spaces, dots and dashes are allowed between them. */
export function isPhone(value: string): boolean {
  const digits = value.replace(/[\s.-]/g, '')
  return /^\+?\d{9,15}$/.test(digits)
}

/** What is wrong with a photo to upload (contract §1.1: JPEG or PNG, at most 5 MB), or null when it is fine. */
export function photoProblem(file: { type: string; size: number }): 'TYPE' | 'SIZE' | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'TYPE'
  if (file.size > PHOTO_MAX_BYTES) return 'SIZE'
  return null
}
