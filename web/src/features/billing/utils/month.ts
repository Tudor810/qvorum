// Months as "YYYY-MM", in local time.

const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export function currentMonth(today = new Date()): string {
  return format(today)
}

/** The month in the address (?month=2026-10), or the current one when it is missing or wrong. */
export function parseMonth(value: string | null): string {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonth()
}

/** The current month and the 12 before it, newest first; `selected` is always in the list. */
export function monthOptions(selected: string, today = new Date()): string[] {
  const months = Array.from({ length: 13 }, (_, i) => format(new Date(today.getFullYear(), today.getMonth() - i, 1)))
  return months.includes(selected) ? months : [...months, selected].sort().reverse()
}
