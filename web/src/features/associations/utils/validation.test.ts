import { ApiError, isFiscalCode, isIban, parseMoney, strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import type { AssociationValues } from '../types'
import { serverFieldErrors, staircaseValue, toInput, toUpdate, toValues, validateAssociation } from './validation'

const t = strings.associations
const valid: AssociationValues = {
  ...toValues(),
  name: 'Bloc A1',
  address: 'Str. Lunga 3',
  fiscalCode: 'ro 1122334',
  iban: 'ro49 aaaa 1b31 0075 9384 0000',
  staircases: [staircaseValue(7, ' A '), staircaseValue(null, 'B')],
}

describe('codes and amounts', () => {
  it('accepts a real IBAN and catches a changed digit', () => {
    expect(isIban('RO49 AAAA 1B31 0075 9384 0000')).toBe(true)
    expect(isIban('RO49AAAA1B31007593840001')).toBe(false)
    expect(isIban('DE89370400440532013000')).toBe(false)
  })

  it('accepts fiscal codes with or without RO', () => {
    expect(['RO12345678', '12345678'].every(isFiscalCode)).toBe(true)
    expect(['', 'RO1', '12345678901', 'AB123'].some(isFiscalCode)).toBe(false)
  })

  it('turns lei into bani', () => {
    expect(['5000', '0', '12,5', '12.05'].map(parseMoney)).toEqual([500000, 0, 1250, 1205])
    expect(['', '-1', '1.234', 'abc'].map(parseMoney)).toEqual([null, null, null, null])
  })
})

describe('association form', () => {
  it('accepts a correct association, and builds both request bodies', () => {
    expect(validateAssociation(valid)).toEqual({})
    expect(toUpdate(valid)).toMatchObject({
      fiscalCode: 'RO1122334',
      iban: 'RO49AAAA1B31007593840000',
      penaltyRate: 0.2,
      approvalThreshold: 500000,
      staircases: [{ id: 7, name: 'A' }, { id: null, name: 'B' }],
    })
    expect(toInput(valid).staircases).toEqual(['A', 'B'])
  })

  it.each<[Partial<AssociationValues>, Partial<Record<keyof AssociationValues, string>>]>([
    [{ dueDay: '29' }, { dueDay: t.dueDayInvalid }],
    [{ dueDay: '1.5' }, { dueDay: t.dueDayInvalid }],
    [{ readingStartDay: '10', readingEndDay: '5' }, { readingEndDay: t.readingEndBeforeStart }],
    [{ penaltyRate: '0.3' }, { penaltyRate: t.penaltyInvalid }],
    [{ penaltyRate: '' }, { penaltyRate: t.penaltyInvalid }],
    [{ graceDays: '-1' }, { graceDays: t.graceDaysInvalid }],
    [{ staircases: [staircaseValue(null, ' ')] }, { staircases: t.staircaseRequired }],
    [{ staircases: [staircaseValue(null, 'A'), staircaseValue(null, 'a')] }, { staircases: t.staircaseDuplicate }],
  ])('refuses %o', (change, errors) => {
    expect(validateAssociation({ ...valid, ...change })).toEqual(errors)
  })

  it('reads nested field names from the server', () => {
    const fields = { 'administrator.email': 'a', 'association.iban': 'b', 'association.staircases[0].name': 'c' }
    expect(serverFieldErrors(new ApiError(400, { message: 'Invalid data.', fields }))).toEqual({
      email: 'a',
      iban: 'b',
      staircases: 'c',
    })
  })
})
