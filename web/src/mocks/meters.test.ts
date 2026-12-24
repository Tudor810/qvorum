// @vitest-environment node
// The multipart path of UC5, end to end in Node (jsdom cannot do it, see src/test/setup.ts):
// the shared submitReading() builds the form, the mock in ./meters.ts reads it.
import { ApiError, createApiClient, getApartmentMeters, getMeterReadings, submitReading } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { resident } from '../test/fixtures'
import { server } from '../test/server'
import { CLOSED_PERIOD_VALUE } from './meters'

const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'jwt-1' })
const photo = () => new File([new Uint8Array(500)], 'meter.jpg', { type: 'image/jpeg' })
const COLD_WATER = 201 // apartment id 2 (number 1), first meter; last reading 227.9 (November 2026)

beforeEach(() => {
  server.use(http.get('*/auth/me', () => HttpResponse.json(resident)))
})

async function statusOf(promise: Promise<unknown>) {
  try {
    await promise
    return 'ok'
  } catch (err) {
    return err instanceof ApiError ? err.status : err
  }
}

describe('meter reading mocks', () => {
  it("saves this month's reading with its photo and the consumption since the previous month", async () => {
    const reading = await submitReading(api, COLD_WATER, { value: 233.5, photo: photo() })

    expect(reading.month).toBe(new Date().toISOString().slice(0, 7))
    expect(reading.consumption).toBeCloseTo(5.6)
    expect(reading.photoUrl).toMatch(/^data:image\/jpeg;base64,/)
    const meters = await getApartmentMeters(api, 2)
    expect(meters[0].lastReading?.id).toBe(reading.id)
  })

  it('replaces a second reading in the same month', async () => {
    await submitReading(api, COLD_WATER, { value: 230, photo: photo() })
    await submitReading(api, COLD_WATER, { value: 231, photo: photo() })
    const readings = await getMeterReadings(api, COLD_WATER)
    expect(readings).toHaveLength(4)
    expect(readings[0].value).toBe(231)
  })

  it('refuses a lower value (400), the closed period (409) and a missing photo (400)', async () => {
    expect(await statusOf(submitReading(api, COLD_WATER, { value: 200, photo: photo() }))).toBe(400)
    expect(await statusOf(submitReading(api, COLD_WATER, { value: CLOSED_PERIOD_VALUE, photo: photo() }))).toBe(409)
    expect(await statusOf(submitReading(api, COLD_WATER, { value: 240, photo: new Blob([]) }))).toBe(400)
  })

  it("refuses another apartment's meters (403) and an unknown meter (404)", async () => {
    expect(await statusOf(getApartmentMeters(api, 999))).toBe(403)
    expect(await statusOf(getMeterReadings(api, 999))).toBe(404)
  })
})
