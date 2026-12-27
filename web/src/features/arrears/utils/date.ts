// Days as "YYYY-MM-DD", in local time.
import { strings } from '@qvorum/shared'

const t = strings.arrears

export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** A real day of this century. While a year is being typed, the date input gives days like "0002-12-01". */
export function isDay(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** The day in the address (?date=2026-12-01), or today when it is missing or wrong. */
export function parseDay(value: string | null): string {
  return value && isDay(value) ? value : todayIso()
}

/** What is wrong with the day of a payment, or null. The server also checks it is not older than the bill. */
export function paidOnProblem(day: string, today = todayIso()): string | null {
  if (!isDay(day)) return t.paidOnRequired
  return day > today ? t.paidOnFuture : null
}

/** The moment sent to the server: now for today, otherwise the middle of that day. */
export function paidAtOf(day: string, now = new Date()): string {
  return (day === todayIso(now) ? now : new Date(`${day}T12:00:00`)).toISOString()
}
