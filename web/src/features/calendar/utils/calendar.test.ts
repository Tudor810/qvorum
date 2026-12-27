import { strings, type Deadline } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { toInput, toValues, validateDeadline } from './deadline'
import { addMonths, lastDayOf, parseMonth, weeksOf } from './month'

const t = strings.calendar
const TODAY = '2026-12-27'
const past: Deadline = {
  id: 1,
  title: 'Lift inspection',
  description: null,
  dueDate: '2026-12-01',
  type: 'INSPECTION',
  remindDaysBefore: 0,
}

it('uses the current month when the address has none, or a wrong one', () => {
  expect(parseMonth('2027-02', TODAY)).toBe('2027-02')
  expect(parseMonth(null, TODAY)).toBe('2026-12')
  expect(parseMonth('2027-13', TODAY)).toBe('2026-12')
  expect(parseMonth('1999-12', TODAY)).toBe('2026-12') // the server starts at 2000
})

it('moves between months and years', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01')
  expect(addMonths('2027-01', -1)).toBe('2026-12')
  expect(lastDayOf('2028-02')).toBe('2028-02-29')
})

it('lays the month out from Monday to Sunday', () => {
  const december = weeksOf('2026-12') // starts on a Tuesday
  expect(december).toHaveLength(5)
  expect(december[0].slice(0, 2)).toEqual([null, '2026-12-01'])
  expect(december[4].slice(2, 5)).toEqual(['2026-12-30', '2026-12-31', null])
  expect(weeksOf('2027-02')).toHaveLength(4) // Monday 1 to Sunday 28
  expect(weeksOf('2026-11')[0]).toEqual([null, null, null, null, null, null, '2026-11-01'])
})

it('needs a title, a future date and 0 to 90 days', () => {
  const values = { ...toValues(), title: 'Lift', dueDate: '2026-12-28' }
  expect(validateDeadline(values, undefined, TODAY)).toEqual({})
  expect(validateDeadline({ ...values, dueDate: TODAY }, undefined, TODAY)).toEqual({ dueDate: t.datePast })
  expect(validateDeadline({ ...values, title: ' ', dueDate: '', remindDaysBefore: '91' }, undefined, TODAY)).toEqual({
    title: t.titleRequired,
    dueDate: t.dateRequired,
    remindDaysBefore: t.remindInvalid,
  })
  expect(validateDeadline({ ...values, remindDaysBefore: '' }, undefined, TODAY)).toEqual({
    remindDaysBefore: t.remindInvalid,
  })
})

it('accepts a past date only when it did not change', () => {
  expect(validateDeadline(toValues(past), past, TODAY)).toEqual({})
  expect(validateDeadline({ ...toValues(past), dueDate: '2026-12-02' }, past, TODAY)).toEqual({ dueDate: t.datePast })
})

it('sends trimmed texts and null for an empty description', () => {
  expect(toInput({ ...toValues(past), title: ' Lift ', description: '  ', remindDaysBefore: '07' })).toEqual({
    title: 'Lift',
    description: null,
    dueDate: '2026-12-01',
    type: 'INSPECTION',
    remindDaysBefore: 7,
  })
})
