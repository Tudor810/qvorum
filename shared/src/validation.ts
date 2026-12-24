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

/** Without spaces and in capitals, as fiscal codes and IBANs are stored. */
export function compactCode(value: string): string {
  return value.replace(/\s/g, '').toUpperCase()
}

/** Romanian fiscal code: 2 to 10 digits, with or without RO in front. */
export function isFiscalCode(value: string): boolean {
  return /^(RO)?\d{2,10}$/.test(compactCode(value))
}

/** Romanian IBAN: RO, 2 check digits, 4 letters for the bank, 16 more characters. The check digits catch typos. */
export function isIban(value: string): boolean {
  const iban = compactCode(value)
  if (!/^RO\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(iban)) return false
  // ISO 13616: move the first 4 characters to the end, turn letters into numbers (A = 10); the rest of ÷ 97 is 1.
  const digits = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55))
  return [...digits].reduce((rest, d) => (rest * 10 + Number(d)) % 97, 0) === 1
}
