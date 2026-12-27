// The period and the meter type in the address: ?from=2026-01&to=2026-12&meter=GAS
import { METER_TYPES, type MeterType, type MonthPeriod } from '@qvorum/shared'

/** The longest period the server accepts, in months. */
const MAX_MONTHS = 60

const format = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

const monthsAgo = (count: number, today: Date) => format(new Date(today.getFullYear(), today.getMonth() - count, 1))

const isMonth = (value: string | null): value is string => value !== null && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

/** What is missing or wrong gets the default: the last 12 months, cold water. */
export function parseFilters(params: URLSearchParams, today = new Date()): MonthPeriod & { meterType: MeterType } {
  const [from, to] = [params.get('from'), params.get('to')]
  return {
    from: isMonth(from) ? from : monthsAgo(11, today),
    to: isMonth(to) ? to : monthsAgo(0, today),
    meterType: METER_TYPES.find((type) => type === params.get('meter')) ?? 'COLD_WATER',
  }
}

/** The last 60 months, newest first; `selected` is always in the list. */
export function monthOptions(selected: string, today = new Date()): string[] {
  const months = Array.from({ length: MAX_MONTHS }, (_, i) => monthsAgo(i, today))
  return months.includes(selected) ? months : [...months, selected].sort().reverse()
}
