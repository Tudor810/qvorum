import { strings } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { isDay, paidAtOf, paidOnProblem, parseDay, todayIso } from './date'

const t = strings.arrears

it('accepts only real days', () => {
  expect(['2026-12-01', '2028-02-29'].map(isDay)).toEqual([true, true])
  expect(['', '0002-12-01', '2026-02-30', '2026-13-01', 'abc'].map(isDay)).toEqual([false, false, false, false, false])
})

it('uses today when the day in the address is wrong', () => {
  expect(parseDay('2026-10-05')).toBe('2026-10-05')
  expect(parseDay('2026-02-30')).toBe(todayIso())
  expect(parseDay(null)).toBe(todayIso())
})

it('checks the day of a payment', () => {
  expect(paidOnProblem('', '2026-12-27')).toBe(t.paidOnRequired)
  expect(paidOnProblem('2026-12-28', '2026-12-27')).toBe(t.paidOnFuture)
  expect(paidOnProblem('2026-12-27', '2026-12-27')).toBeNull()
})

it('sends the current time for today, and noon for an earlier day', () => {
  const now = new Date(2026, 11, 27, 9, 30)
  expect(paidAtOf('2026-12-27', now)).toBe(now.toISOString())
  expect(paidAtOf('2026-12-20', now)).toBe(new Date(2026, 11, 20, 12).toISOString())
})
