import type { BillItem } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { payableBill } from './payable'

const bill = (month: string, status: BillItem['status']) => ({ month, status }) as BillItem

it('is the newest unpaid bill, whatever the order', () => {
  const bills = [bill('2026-10', 'UNPAID'), bill('2026-12', 'PAID'), bill('2026-11', 'UNPAID')]
  expect(payableBill(bills)?.month).toBe('2026-11')
})

it('is null when everything is paid', () => {
  expect(payableBill([bill('2026-10', 'PAID')])).toBeNull()
  expect(payableBill([])).toBeNull()
})
