import type { IsoDate, Money } from './types'

const ron = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'RON' })
const date = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })

/** 12345 → "RON 123.45" */
export function formatMoney(amount: Money): string {
  return ron.format(amount / 100)
}

/** "2026-10-19" → "19 October 2026" */
export function formatDate(value: IsoDate | Date): string {
  return date.format(typeof value === 'string' ? new Date(value) : value)
}

const month = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** "2026-12" or "2026-12-01" → "December 2026" */
export function formatMonth(value: string): string {
  return month.format(new Date(`${value.slice(0, 7)}-01T00:00:00Z`))
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

/** "2026-12-21T18:00:00Z" → "21 December 2026 at 20:00", in the user's time zone */
export function formatDateTime(value: string): string {
  return dateTime.format(new Date(value))
}

const percent = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })

/** 54.24 → "54.2%" */
export function formatPercent(value: number): string {
  return `${percent.format(value)}%`
}

/** "123.45" or "123,4" (lei) → 12345 (bani); null when it is not an amount of 0 or more. */
export function parseMoney(text: string): Money | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null
}

/** The first part of a long text, cut at a word, for the list. */
export function excerpt(text: string, max = 140): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  const cut = flat.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max)}…`
}
