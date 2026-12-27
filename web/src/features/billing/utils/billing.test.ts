import { ApiError, strings, type BillItem, type Invoice } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { amountFor, categoriesOf, missingReadings, totalOf } from './bill'
import { toInput, toValues, validateInvoice, withSplitMethod } from './invoice'
import { currentMonth, monthOptions, parseMonth } from './month'

const t = strings.billing
const invoice: Invoice = {
  id: 1,
  supplier: 'Aqua',
  number: 'A-1',
  issueDate: '2026-12-02',
  month: '2026-11',
  category: 'Cold water',
  amount: 125050,
  splitMethod: 'CONSUMPTION',
  status: 'VALID',
}

it('lists the current month and the 12 before it, plus the selected one', () => {
  const months = monthOptions('2026-02', new Date(2026, 1, 28))
  expect(months).toHaveLength(13)
  expect([months[0], months[1], months[12]]).toEqual(['2026-02', '2026-01', '2025-02'])
  expect(monthOptions('2020-05', new Date(2026, 1, 28)).at(-1)).toBe('2020-05')
})

it('uses the current month when the one in the address is wrong', () => {
  expect(parseMonth('2026-10')).toBe('2026-10')
  expect(parseMonth('2026-13')).toBe(currentMonth())
  expect(parseMonth(null)).toBe(currentMonth())
})

it('turns an invoice into form values and back', () => {
  const { id: _id, status: _status, ...input } = invoice
  expect(toValues(invoice, '2020-01').amount).toBe('1250.50')
  expect(toInput(toValues(invoice, '2020-01'))).toEqual(input)
})

it('checks the invoice', () => {
  const errors = validateInvoice({ ...toValues(undefined, '2026-11'), amount: '0' })
  expect(errors).toEqual({
    supplier: t.supplierRequired,
    number: t.numberRequired,
    issueDate: t.issueDateRequired,
    category: t.categoryRequired,
    amount: t.amountInvalid,
  })
  expect(validateInvoice(toValues(invoice, ''))).toEqual({})
})

it('asks for the category again when it cannot be measured', () => {
  const cleaning = { ...toValues(undefined, '2026-11'), category: 'Cleaning' }
  expect(withSplitMethod(cleaning, 'CONSUMPTION').category).toBe('')
  expect(withSplitMethod(cleaning, 'OCCUPANTS').category).toBe('Cleaning')
  expect(withSplitMethod({ ...cleaning, category: 'Gas' }, 'CONSUMPTION').category).toBe('Gas')
})

it('adds up the bill by category', () => {
  const line = (category: string, amount: number) => ({ category, amount, splitMethod: 'SHARE' as const })
  const items = [
    { lines: [line('Gas', 100), line('Repairs', 5), line('Repairs', 7)], arrears: 30, penalties: 1, total: 143 },
    { lines: [line('Gas', 200), line('Repairs', 5), line('Repairs', 7)], arrears: 0, penalties: 0, total: 212 },
  ] as BillItem[]
  expect(categoriesOf(items)).toEqual(['Gas', 'Repairs'])
  expect(amountFor(items, 'Gas')).toBe(300)
  expect(amountFor([items[0]], 'Repairs')).toBe(12)
  expect(totalOf(items, 'total')).toBe(355)
})

it('reads the apartments without readings only from a 422', () => {
  expect(missingReadings(new ApiError(422, { message: 'x', apartments: ['4', '12'] }))).toEqual(['4', '12'])
  expect(missingReadings(new ApiError(409, { message: 'x' }))).toEqual([])
})
