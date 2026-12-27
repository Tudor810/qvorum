import type { IsoDate } from './types'

// Months as text, "2026-12", as the server sends them.

/** The month of a date as "YYYY-MM", in local time. */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** A date as "YYYY-MM-DD", in local time. */
export function isoDateOf(date: Date): IsoDate {
  return `${monthOf(date)}-${String(date.getDate()).padStart(2, '0')}`
}

/** addMonths('2026-12', 1) → "2027-01". Counted in UTC, so the clock change moves nothing. */
export function addMonths(month: string, count: number): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}
