// Mocks for UC5 – Submit meter readings (only for the tests: the server has them).
// Every apartment has three meters with readings for September–November 2026; this month is open.
// A second reading in the same month replaces the first one.
// To try the error paths:
//   - a value below the previous month's reading gives 400;
//   - the value 99999 gives 409 "The reading period is closed." (stands in for a day outside the period);
//   - another apartment's meters (/apartments/999/meters) give 403, an unknown meter 404.
import { PHOTO_MAX_BYTES, type Meter, type MeterReading, type MeterType, type User } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { toDataUrl, uploadedFile } from './files'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

export const CLOSED_PERIOD_VALUE = 99999

/** A picture of a meter display showing the value, standing in for the resident's photo. */
function displayPhoto(value: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120"><rect width="320" height="120" rx="12" fill="#1f2937"/>` +
    `<rect x="20" y="30" width="280" height="60" rx="6" fill="#111827" stroke="#4b5563"/>` +
    `<text x="160" y="72" font-family="monospace" font-size="32" fill="#e5e7eb" text-anchor="middle">${value.toFixed(3)}</text></svg>`
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

const SEED: { type: MeterType; suffix: string; values: [number, number, number] }[] = [
  { type: 'COLD_WATER', suffix: 'CW', values: [215.12, 221.48, 227.9] },
  { type: 'HOT_WATER', suffix: 'HW', values: [98.4, 101.75, 105.02] },
  { type: 'GAS', suffix: 'GAS', values: [1530.2, 1561.9, 1610.35] },
]
const SEED_MONTHS = ['2026-09', '2026-10', '2026-11']
const FIRST_VALUE_BEFORE_SEED: Record<MeterType, number> = { COLD_WATER: 209.0, HOT_WATER: 95.2, GAS: 1502.0 }

let nextReadingId = 5000

/** Apartment id → number in the server's database after V5: they are not the same. */
const SEED_NUMBERS: Record<number, string> = { 1: '2', 2: '1', 3: '4', 4: '3' }

/** Serial numbers as in the server's seed: M3-1-CW for apartment 1. Ids 21 and up are in the mock-only block T5. */
const serialPrefix = (apartmentId: number) =>
  apartmentId > 20 ? `T5-${apartmentId - 20}` : `M3-${SEED_NUMBERS[apartmentId] ?? apartmentId}`

function apartmentData(apartmentId: number) {
  let data = mockDb.meters.get(apartmentId)
  if (!data) {
    const meters = SEED.map((m, i) => ({
      id: apartmentId * 100 + i + 1,
      type: m.type,
      serialNumber: `${serialPrefix(apartmentId)}-${m.suffix}`,
    }))
    const readings: MeterReading[] = []
    SEED.forEach((m, i) => {
      let previous = FIRST_VALUE_BEFORE_SEED[m.type]
      m.values.forEach((value, k) => {
        readings.push({
          id: nextReadingId++,
          meterId: meters[i].id,
          month: SEED_MONTHS[k],
          value,
          consumption: Math.round((value - previous) * 1000) / 1000,
          photoUrl: displayPhoto(value),
          submittedAt: `${SEED_MONTHS[k]}-${20 + i}T17:30:00Z`,
        })
        previous = value
      })
    })
    mockDb.meters.set(apartmentId, (data = { meters, readings }))
  }
  return data
}

/** Readings of one meter, newest first (contract §1.5). */
function readingsOf(apartmentId: number, meterId: number): MeterReading[] {
  return apartmentData(apartmentId)
    .readings.filter((r) => r.meterId === meterId)
    .sort((a, b) => b.month.localeCompare(a.month))
}

/** The apartment's meters, each with its last reading. */
export function metersOf(apartmentId: number): Meter[] {
  return apartmentData(apartmentId).meters.map((m) => ({ ...m, lastReading: readingsOf(apartmentId, m.id)[0] ?? null }))
}

/** Replaces the apartment's meters (UC12). The removed ones and their readings are no longer shown. */
export function saveMeters(apartmentId: number, meters: Omit<Meter, 'lastReading'>[]) {
  const readings = mockDb.meters.get(apartmentId)?.readings ?? []
  mockDb.meters.set(apartmentId, { meters, readings: readings.filter((r) => meters.some((m) => m.id === r.meterId)) })
}

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

/** The user's meter with this id, or null when it is not theirs. */
function ownMeter(user: User, meterId: number) {
  if (user.apartmentId === null) return null
  return apartmentData(user.apartmentId).meters.find((m) => m.id === meterId) ?? null
}

export const meterHandlers = [
  http.get(apiUrl('/apartments/:id/meters'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (user.apartmentId === null || Number(params.id) !== user.apartmentId) {
      return apiError(403, 'You can only see the meters of your apartment.')
    }
    return HttpResponse.json(metersOf(user.apartmentId))
  }),

  http.get(apiUrl('/meters/:id/readings'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const meter = ownMeter(user, Number(params.id))
    if (!meter) return apiError(404, 'Meter not found.')
    return HttpResponse.json(readingsOf(user.apartmentId!, meter.id))
  }),

  // Submit this month's reading (multipart: value, photo)
  http.post(apiUrl('/meters/:id/readings'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const meter = ownMeter(user, Number(params.id))
    if (!meter) return apiError(404, 'Meter not found.')

    const form = await request.formData()
    const value = Number(form.get('value'))
    const photo = uploadedFile(form.get('photo'))
    if (!Number.isFinite(value) || value < 0) {
      return apiError(400, 'Invalid data.', { value: 'Enter a number, 0 or more.' })
    }
    if (!photo) return apiError(400, 'Invalid data.', { photo: 'Add a photo of the meter.' })
    if (photo.size > PHOTO_MAX_BYTES) return apiError(413, 'The photo is larger than 5 MB.')
    if (value === CLOSED_PERIOD_VALUE) return apiError(409, 'The reading period is closed.')

    const month = currentMonth()
    const data = apartmentData(user.apartmentId!)
    const previous = readingsOf(user.apartmentId!, meter.id).find((r) => r.month < month)
    if (previous && value < previous.value) {
      return apiError(400, 'The reading cannot be lower than the previous one.', {
        value: 'The reading cannot be lower than the previous one.',
      })
    }

    const reading: MeterReading = {
      id: nextReadingId++,
      meterId: meter.id,
      month,
      value,
      consumption: Math.round((value - (previous?.value ?? 0)) * 1000) / 1000,
      photoUrl: await toDataUrl(photo),
      submittedAt: new Date().toISOString(),
    }
    // One reading per meter and month: a new one replaces this month's.
    data.readings = data.readings.filter((r) => !(r.meterId === meter.id && r.month === month))
    data.readings.push(reading)
    return HttpResponse.json(reading, { status: 201 })
  }),
]
