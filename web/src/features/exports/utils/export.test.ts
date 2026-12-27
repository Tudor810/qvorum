import { strings } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { fileNameOf, hasRows, initialValues, validateExport } from './export'

const t = strings.exports
const values = initialValues(new Date(2027, 0, 5))

it('starts with last month’s bill, this month’s payments and today’s arrears', () => {
  expect(values).toEqual({ list: 'bill', month: '2026-12', from: '2027-01-01', to: '2027-01-05', date: '2027-01-05' })
})

it('checks only the fields of the chosen list', () => {
  const wrong = { ...values, from: '', to: '', date: '' }
  expect(validateExport(wrong)).toEqual({})
  expect(validateExport({ ...wrong, list: 'arrears' })).toEqual({ date: t.dateRequired })
  expect(validateExport({ ...wrong, list: 'payments' })).toEqual({ from: t.dateRequired, to: t.dateRequired })
  expect(validateExport({ ...values, list: 'payments', from: '2027-01-06' })).toEqual({ to: t.periodInvalid })
  expect(validateExport({ ...values, list: 'payments', from: values.to })).toEqual({})
})

it('names the file after the list and its period', () => {
  expect(fileNameOf(values)).toBe('qvorum-bill-2026-12.csv')
  expect(fileNameOf({ ...values, list: 'payments' })).toBe('qvorum-payments-2027-01-01-2027-01-05.csv')
  expect(fileNameOf({ ...values, list: 'arrears' })).toBe('qvorum-arrears-2027-01-05.csv')
})

it('knows a file with only the column names', () => {
  expect(hasRows('Apartment;Total\r\n')).toBe(false)
  expect(hasRows('Apartment;Total\r\n1;210,00\r\n')).toBe(true)
})
