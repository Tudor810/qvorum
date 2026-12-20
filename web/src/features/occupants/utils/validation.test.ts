import { strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { monthOf, toOccupancyInput, validateDeclaration } from './validation'

const t = strings.occupants

describe('validateDeclaration', () => {
  it('accepts a whole number, 0 included, and a month', () => {
    expect(validateDeclaration({ occupants: '0', month: '2027-01' })).toEqual({})
    expect(validateDeclaration({ occupants: ' 4 ', month: '2027-12' })).toEqual({})
  })

  it('refuses an empty, negative or fractional number', () => {
    expect(validateDeclaration({ occupants: '', month: '2027-01' }).occupants).toBe(t.countRequired)
    expect(validateDeclaration({ occupants: '-1', month: '2027-01' }).occupants).toBe(t.countInvalid)
    expect(validateDeclaration({ occupants: '2.5', month: '2027-01' }).occupants).toBe(t.countInvalid)
  })

  it('needs a month', () => {
    expect(validateDeclaration({ occupants: '2', month: '' }).month).toBe(t.monthRequired)
  })
})

describe('toOccupancyInput', () => {
  it('sends a number and the first day of the month', () => {
    expect(toOccupancyInput({ occupants: '4', month: '2027-01' })).toEqual({ occupants: 4, validFrom: '2027-01-01' })
  })
})

describe('monthOf', () => {
  it('formats a date as YYYY-MM', () => {
    expect(monthOf(new Date(2026, 0, 31))).toBe('2026-01')
  })
})
