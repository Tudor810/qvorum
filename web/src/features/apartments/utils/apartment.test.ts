import { ApiError, strings, type Apartment } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import type { ApartmentValues } from '../types'
import { newMeter, serverErrors, shareToPercent, sortApartments, toInput, validateApartment, wrongShareTotal } from './apartment'

const t = strings.apartments
const meter = (key: number, serialNumber: string) => ({ key, id: null, type: 'GAS' as const, serialNumber })
const valid: ApartmentValues = {
  number: ' 5 ',
  staircaseId: 1,
  floor: '-1',
  area: '54,25',
  share: '2.34',
  meters: [meter(1, ' G-1 ')],
}

describe('apartment form', () => {
  it('builds the request: trimmed, share as a fraction', () => {
    expect(validateApartment(valid)).toEqual({})
    expect(toInput(valid)).toEqual({
      number: '5',
      staircaseId: 1,
      floor: -1,
      area: 54.25,
      share: 0.0234,
      meters: [{ id: null, type: 'GAS', serialNumber: 'G-1' }],
    })
  })

  it('refuses wrong values, and blank or repeated serial numbers', () => {
    expect(validateApartment({ ...valid, number: ' ', floor: '1.5', area: '0', share: '101' })).toEqual({
      number: t.numberRequired,
      floor: t.floorInvalid,
      area: t.areaInvalid,
      share: t.shareInvalid,
    })
    expect(validateApartment({ ...valid, meters: [meter(1, 'A1'), meter(2, 'a1 '), meter(3, '')] }).meters).toEqual({
      2: t.serialDuplicate,
      3: t.serialRequired,
    })
  })

  it('puts the server’s message on the right meter', () => {
    const fields = { number: 'n', 'meters[1].serialNumber': 's', other: 'x' }
    const values = { ...valid, meters: [meter(7, 'a'), meter(8, 'b')] }
    expect(serverErrors(new ApiError(400, { message: '', fields }), values)).toEqual({ number: 'n', meters: { 8: 's' } })
  })

  it('offers the first meter type that is missing', () => {
    expect(newMeter([]).type).toBe('COLD_WATER')
    expect(newMeter([{ ...meter(1, ''), type: 'COLD_WATER' }]).type).toBe('HOT_WATER')
  })
})

describe('apartments table', () => {
  const apartment = (number: string, staircaseId: number, share: number) => ({ number, staircaseId, share }) as Apartment

  it('orders by staircase, then 2 before 10', () => {
    const list = [apartment('10', 1, 0), apartment('1', 2, 0), apartment('2', 1, 0)]
    const staircases = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]
    expect(sortApartments(list, staircases).map((a) => a.number)).toEqual(['2', '10', '1'])
  })

  it('checks that the shares add up to 100%, without rounding errors', () => {
    expect(wrongShareTotal([0.1, 0.2, 0.7].map((s) => apartment('1', 1, s)))).toBeNull()
    expect(wrongShareTotal([0.55, 0.4].map((s) => apartment('1', 1, s)))).toBe('95')
    expect(wrongShareTotal([])).toBeNull()
    expect(shareToPercent(0.0234)).toBe('2.34')
  })
})
