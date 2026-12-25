// Mocks for UC6 – Declare number of occupants (only for the tests: the server has them).
// Every apartment starts with 3 occupants since September 2026. Months up to BILLED_THROUGH are billed.
// To try the error paths:
//   - "Applies from" November 2026 or earlier gives 409 "This month is already billed.";
//   - another apartment's id (e.g. /apartments/999/occupancy) gives 403.
import type { OccupancyDeclaration, OccupancyInput } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

/** The last month with a published bill (the November bill is out in December). */
export const BILLED_THROUGH = '2026-11'

export function declarationOf(apartmentId: number): OccupancyDeclaration {
  return (
    mockDb.occupancy.get(apartmentId) ?? {
      apartmentId,
      occupants: 3,
      validFrom: '2026-09-01',
      declaredAt: '2026-08-28T18:12:00Z',
    }
  )
}

export const occupancyHandlers = [
  http.get(apiUrl('/apartments/:id/occupancy'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (Number(params.id) !== user.apartmentId) return apiError(403, 'You can only see your own apartment.')
    return HttpResponse.json(declarationOf(user.apartmentId))
  }),

  http.put(apiUrl('/apartments/:id/occupancy'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (Number(params.id) !== user.apartmentId) return apiError(403, 'You can only declare for your own apartment.')

    const body = (await request.json()) as OccupancyInput
    if (!Number.isInteger(body.occupants) || body.occupants < 0) {
      return apiError(400, 'The number of occupants cannot be negative.', {
        occupants: 'The number of occupants cannot be negative.',
      })
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(body.validFrom ?? '')) {
      return apiError(400, 'Invalid data.', { validFrom: 'Choose the first day of a month.' })
    }
    if (body.validFrom.slice(0, 7) <= BILLED_THROUGH) return apiError(409, 'This month is already billed.')

    const declaration: OccupancyDeclaration = {
      apartmentId: user.apartmentId,
      occupants: body.occupants,
      validFrom: body.validFrom,
      declaredAt: new Date().toISOString(),
    }
    mockDb.occupancy.set(user.apartmentId, declaration)
    return HttpResponse.json(declaration)
  }),
]
