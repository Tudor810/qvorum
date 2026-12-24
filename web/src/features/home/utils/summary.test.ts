import type { BillItem, Meter, Vote } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { isoDateOf, isOverdue, metersToRead, votesToCast } from './summary'

describe('home summary', () => {
  it('writes a local date with leading zeros', () => {
    expect(isoDateOf(new Date(2027, 0, 5))).toBe('2027-01-05')
  })

  it('counts a bill as overdue only after its due date, and only while unpaid', () => {
    const bill = { status: 'UNPAID', dueDate: '2026-12-20' } as BillItem
    expect(isOverdue(bill, '2026-12-20')).toBe(false)
    expect(isOverdue(bill, '2026-12-21')).toBe(true)
    expect(isOverdue({ ...bill, status: 'PAID' }, '2026-12-21')).toBe(false)
  })

  it('keeps the meters without a reading this month, also those never read', () => {
    const meters = [
      { id: 1, lastReading: { month: '2026-12' } },
      { id: 2, lastReading: { month: '2026-11' } },
      { id: 3, lastReading: null },
    ] as Meter[]
    expect(metersToRead(meters, '2026-12').map((m) => m.id)).toEqual([2, 3])
  })

  it('keeps the votes not cast yet, the first to end first', () => {
    const votes = [
      { id: 1, myOptionId: null, deadline: '2027-01-10T10:00:00Z' },
      { id: 2, myOptionId: 21, deadline: '2027-01-01T10:00:00Z' },
      { id: 3, myOptionId: null, deadline: '2027-01-05T10:00:00Z' },
    ] as Vote[]
    expect(votesToCast(votes).map((v) => v.id)).toEqual([3, 1])
  })
})
