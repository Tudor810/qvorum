import { expect, it } from 'vitest'
import { monthOf } from './month'

it('formats a date as YYYY-MM', () => {
  expect(monthOf(new Date(2026, 0, 31))).toBe('2026-01')
  expect(monthOf(new Date(2026, 11, 1))).toBe('2026-12')
})
