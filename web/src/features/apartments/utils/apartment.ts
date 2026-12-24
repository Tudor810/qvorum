// The apartment form's rules and conversions, and how the table orders and sums the apartments.
import {
  ApiError,
  METER_TYPES,
  strings,
  type Apartment,
  type ApartmentInput,
  type ApiErrorBody,
  type Staircase,
} from '@qvorum/shared'
import type { ApartmentErrors, ApartmentValues, MeterValue } from '../types'

const t = strings.apartments

/** 0.0234 → "2.34"; without the rounding errors of 0.0234 * 100. */
export const shareToPercent = (share: number) => String(Math.round(share * 10000) / 100)

const byText = new Intl.Collator('en', { numeric: true })

/** By staircase (in the association's order), then by number: 2 before 10. */
export function sortApartments(apartments: Apartment[], staircases: Staircase[]): Apartment[] {
  const order = new Map(staircases.map((s, i) => [s.id, i]))
  return [...apartments].sort(
    (a, b) =>
      (order.get(a.staircaseId) ?? 0) - (order.get(b.staircaseId) ?? 0) || byText.compare(a.number, b.number),
  )
}

/** The total of the shares in percent when it is not 100, otherwise null. */
export function wrongShareTotal(apartments: Apartment[]): string | null {
  // Whole ten-thousandths, so rounding errors do not add up.
  const total = apartments.reduce((sum, a) => sum + Math.round(a.share * 10000), 0)
  return apartments.length === 0 || total === 10000 ? null : String(total / 100)
}

let nextKey = 1

/** A new meter, of the first type the apartment does not have yet. */
export function newMeter(existing: MeterValue[]): MeterValue {
  const type = METER_TYPES.find((type) => !existing.some((m) => m.type === type)) ?? METER_TYPES[0]
  return { key: nextKey++, id: null, type, serialNumber: '' }
}

export function toValues(apartment: Apartment | undefined, staircases: Staircase[]): ApartmentValues {
  if (!apartment) {
    return { number: '', staircaseId: staircases[0]?.id ?? 0, floor: '', area: '', share: '', meters: [] }
  }
  return {
    number: apartment.number,
    staircaseId: apartment.staircaseId,
    floor: String(apartment.floor),
    area: String(apartment.area),
    share: shareToPercent(apartment.share),
    meters: apartment.meters.map(({ id, type, serialNumber }) => ({ key: nextKey++, id, type, serialNumber })),
  }
}

/** "54.2" or "54,2", 0 or more, at most 2 decimals; otherwise NaN. */
const decimal = (text: string) => (/^\d+([.,]\d{1,2})?$/.test(text.trim()) ? Number(text.replace(',', '.')) : NaN)

export function validateApartment(values: ApartmentValues): ApartmentErrors {
  const errors: ApartmentErrors = {}
  if (!values.number.trim()) errors.number = t.numberRequired
  if (!/^-?\d{1,3}$/.test(values.floor.trim())) errors.floor = t.floorInvalid
  if (!(decimal(values.area) > 0)) errors.area = t.areaInvalid
  if (!(decimal(values.share) <= 100)) errors.share = t.shareInvalid

  const meters: Record<number, string> = {}
  const seen = new Set<string>()
  for (const meter of values.meters) {
    const serial = meter.serialNumber.trim().toLowerCase()
    if (!serial) meters[meter.key] = t.serialRequired
    else if (seen.has(serial)) meters[meter.key] = t.serialDuplicate
    seen.add(serial)
  }
  if (Object.keys(meters).length > 0) errors.meters = meters
  return errors
}

/** The request body. Call only with values that passed validateApartment. */
export function toInput(values: ApartmentValues): ApartmentInput {
  return {
    number: values.number.trim(),
    staircaseId: values.staircaseId,
    floor: Number(values.floor),
    area: decimal(values.area),
    share: Math.round(decimal(values.share) * 100) / 10000,
    meters: values.meters.map(({ id, type, serialNumber }) => ({ id, type, serialNumber: serialNumber.trim() })),
  }
}

/** The per-field messages of a 400; "meters[1].serialNumber" goes to the second meter. */
export function serverErrors(err: unknown, values: ApartmentValues): ApartmentErrors {
  if (!(err instanceof ApiError) || err.status !== 400) return {}
  const fields = (err.body as Partial<ApiErrorBody> | undefined)?.fields ?? {}
  const errors: ApartmentErrors = {}
  for (const [name, message] of Object.entries(fields)) {
    const meter = values.meters[Number(/^meters\[(\d+)\]/.exec(name)?.[1] ?? NaN)]
    if (meter) errors.meters = { ...errors.meters, [meter.key]: message }
    else if (name === 'number' || name === 'floor' || name === 'area' || name === 'share') errors[name] = message
  }
  return errors
}
