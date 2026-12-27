import { expect, it } from 'vitest'
import { axisTicks, showsLabel } from './chart'
import { monthOptions, parseFilters } from './period'

const today = new Date(2026, 1, 28)

it('uses the last 12 months and cold water when the address says nothing, or something wrong', () => {
  const defaults = { from: '2025-03', to: '2026-02', meterType: 'COLD_WATER' }
  expect(parseFilters(new URLSearchParams(), today)).toEqual(defaults)
  expect(parseFilters(new URLSearchParams('from=2026-13&to=x&meter=OIL'), today)).toEqual(defaults)
  expect(parseFilters(new URLSearchParams('from=2026-01&to=2026-02&meter=GAS'), today)).toEqual({
    from: '2026-01',
    to: '2026-02',
    meterType: 'GAS',
  })
})

it('offers the last 60 months, plus the selected one', () => {
  expect(monthOptions('2026-02', today)).toHaveLength(60)
  expect(monthOptions('2026-02', today).at(-1)).toBe('2021-03')
  expect(monthOptions('2020-01', today).at(-1)).toBe('2020-01')
})

it('rounds the axis up to simple values', () => {
  expect(axisTicks(730)).toEqual([0, 200, 400, 600, 800])
  expect(axisTicks(100)).toEqual([0, 25, 50, 75, 100])
  expect(axisTicks(0)).toEqual([0])
  expect(axisTicks(3.4)).toEqual([0, 1, 2, 3, 4])
})

it('leaves out labels when there are many months, but never the last one', () => {
  const shown = (count: number) => Array.from({ length: count }, (_, i) => i).filter((i) => showsLabel(i, count, 6))
  expect(shown(4)).toEqual([0, 1, 2, 3])
  expect(shown(12)).toEqual([1, 3, 5, 7, 9, 11])
  expect(shown(60)).toHaveLength(6)
  expect(shown(60)).toContain(59)
})
