// The month of the calendar, "2026-12", and its days, "2026-12-28". Counted in UTC, so the clock change moves nothing.
import { todayIso } from '../../arrears'

const start = (month: string) => new Date(`${month}-01T00:00:00Z`)

/** The month in the address (?month=2026-12), or the current one when it is missing or wrong. */
export function parseMonth(value: string | null, today = todayIso()): string {
  return value && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7)
}

/** addMonths('2026-12', 1) → "2027-01" */
export function addMonths(month: string, count: number): string {
  const date = start(month)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}

export function lastDayOf(month: string): string {
  const date = start(addMonths(month, 1))
  date.setUTCDate(0)
  return date.toISOString().slice(0, 10)
}

/** The rows of the calendar, from Monday to Sunday; null for the cells outside the month. */
export function weeksOf(month: string): (string | null)[][] {
  const before = (start(month).getUTCDay() + 6) % 7 // getUTCDay: 0 is Sunday
  const days = Number(lastDayOf(month).slice(8))
  return Array.from({ length: Math.ceil((before + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday - before + 1
      return day >= 1 && day <= days ? `${month}-${String(day).padStart(2, '0')}` : null
    }),
  )
}
