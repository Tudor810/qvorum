// Mocks for UC12 – Manage apartments and meters (the server does not implement them yet).
// Association 1 has the apartments of the server's seed (V5), with the same ids and numbers: 1-4. Association 2 (mocks only) has two.
// To try the error paths:
//   - a number that exists in the association (e.g. 1), or the serial of another meter (e.g. M3-2-CW), gives 409;
//   - deleting an apartment with an account (1, 2, 3) gives 409; apartment 4 can be deleted.
import { METER_TYPES, type Apartment, type ApartmentInput, type Association } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { selectedAssociationOf } from './associations'
import { metersOf, saveMeters } from './meters'
import { declarationOf } from './occupancy'
import { apiError, apiUrl, latency, mockDb } from './utils'

type StoredApartment = Omit<Apartment, 'meters'>

const seed = (
  id: number,
  staircaseId: number,
  number: string,
  floor: number,
  area: number,
  share: number,
  residentName: string | null = null,
): StoredApartment => ({ id, staircaseId, number, floor, area, share, occupants: 3, residentName })

const SEED: Record<number, StoredApartment[]> = {
  1: [
    seed(1, 1, '2', 1, 54.2, 0.26, 'Elena Rusu'),
    seed(2, 1, '1', 0, 54.2, 0.26, 'Ana Popescu'),
    seed(3, 2, '4', 1, 41.5, 0.24),
    seed(4, 2, '3', 0, 41.5, 0.24, 'Ioana Dobre'),
  ],
  2: [seed(21, 3, '1', 0, 62, 0.55), seed(22, 3, '2', 1, 48.5, 0.4)],
}

let nextId = 3000

/** The association's apartments. Changes are kept until the page reloads. */
export function apartmentsOf(associationId: number): StoredApartment[] {
  let list = mockDb.apartments.get(associationId)
  if (!list) mockDb.apartments.set(associationId, (list = structuredClone(SEED[associationId] ?? [])))
  return list
}

const isSeeded = (id: number) => Object.values(SEED).some((list) => list.some((a) => a.id === id))

/** With its meters and the current number of occupants (0 until the resident declares it). */
const toApartment = (stored: StoredApartment): Apartment => ({
  ...stored,
  occupants: isSeeded(stored.id) || mockDb.occupancy.has(stored.id) ? declarationOf(stored.id).occupants : 0,
  meters: metersOf(stored.id),
})

/** What is wrong with the input, as the error to answer with, or null. id: the apartment being edited. */
function problem(association: Association, input: ApartmentInput, id: number | null) {
  const fields: Record<string, string> = {}
  if (!input.number?.trim()) fields.number = 'Enter the apartment number.'
  if (!association.staircases.some((s) => s.id === input.staircaseId)) fields.staircaseId = 'Choose a staircase.'
  if (!Number.isInteger(input.floor)) fields.floor = 'Enter a whole number.'
  if (!(input.area > 0)) fields.area = 'Enter the area, more than 0.'
  if (!(input.share >= 0 && input.share <= 1)) fields.share = 'Enter a share from 0 to 100%.'
  input.meters.forEach((m, i) => {
    if (!m.serialNumber?.trim()) fields[`meters[${i}].serialNumber`] = 'Enter the serial number.'
    if (!METER_TYPES.includes(m.type)) fields[`meters[${i}].type`] = 'Choose the type.'
  })
  if (Object.keys(fields).length > 0) return apiError(400, 'Invalid data.', fields)

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  if (apartmentsOf(association.id).some((a) => a.id !== id && same(a.number, input.number))) {
    return apiError(409, `Apartment ${input.number.trim()} already exists.`)
  }
  // Serial numbers are unique across all the associations.
  const others = [1, 2, ...mockDb.apartments.keys()].flatMap(apartmentsOf).filter((a) => a.id !== id)
  const used = others.flatMap((a) => metersOf(a.id)).map((m) => m.serialNumber)
  const taken = input.meters.find((m) => used.some((s) => same(s, m.serialNumber)))
  return taken ? apiError(409, `The meter serial number ${taken.serialNumber} is already used.`) : null
}

function save(association: Association, input: ApartmentInput, current: StoredApartment | null): Apartment {
  const { meters, ...details } = input
  if (current) metersOf(current.id) // creates the seeded meters and readings first, so the kept ones stay
  const stored: StoredApartment = { occupants: 0, residentName: null, ...current, ...details, id: current?.id ?? nextId++ }
  const list = apartmentsOf(association.id)
  mockDb.apartments.set(
    association.id,
    current ? list.map((a) => (a.id === stored.id ? stored : a)) : [stored, ...list],
  )
  saveMeters(stored.id, meters.map((m) => ({ ...m, id: m.id ?? nextId++ })))
  return toApartment(stored)
}

export const apartmentHandlers = [
  http.get(apiUrl('/apartments'), async ({ request }) => {
    await latency()
    const association = await selectedAssociationOf(request)
    if (association instanceof Response) return association
    return HttpResponse.json(apartmentsOf(association.id).map(toApartment))
  }),

  http.post(apiUrl('/apartments'), async ({ request }) => {
    await latency()
    const association = await selectedAssociationOf(request)
    if (association instanceof Response) return association
    const input = (await request.json()) as ApartmentInput
    return problem(association, input, null) ?? HttpResponse.json(save(association, input, null), { status: 201 })
  }),

  http.put(apiUrl('/apartments/:id'), async ({ request, params }) => {
    await latency()
    const association = await selectedAssociationOf(request)
    if (association instanceof Response) return association
    const current = apartmentsOf(association.id).find((a) => a.id === Number(params.id))
    if (!current) return apiError(404, 'Apartment not found.')
    const input = (await request.json()) as ApartmentInput
    return problem(association, input, current.id) ?? HttpResponse.json(save(association, input, current))
  }),

  http.delete(apiUrl('/apartments/:id'), async ({ request, params }) => {
    await latency()
    const association = await selectedAssociationOf(request)
    if (association instanceof Response) return association
    const list = apartmentsOf(association.id)
    const current = list.find((a) => a.id === Number(params.id))
    if (!current) return apiError(404, 'Apartment not found.')
    if (current.residentName) {
      return apiError(409, 'The apartment has payments, bills or an account.')
    }
    mockDb.apartments.set(association.id, list.filter((a) => a !== current))
    mockDb.meters.delete(current.id)
    return new HttpResponse(null, { status: 204 })
  }),
]
