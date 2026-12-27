// Mocks for UC3 – View notice board and confirm reading (only for the tests: the server has them).
// To try the error path: open /notice-board/999 (any id that is not below gives 404).
import { ANNOUNCEMENT_TYPES, type Announcement, type AnnouncementType } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

type SeedAnnouncement = Omit<Announcement, 'read'> & { readInSeed: boolean }

/** The demo building's notice board. readCount: residents who confirmed, before any change in the mocks. */
const ANNOUNCEMENTS: SeedAnnouncement[] = [
  {
    id: 6,
    title: 'Hot water shut-off on Monday',
    content:
      'Because of repairs to the district heating network, there will be no hot water on Monday, 28 December, ' +
      'between 08:00 and 16:00.\n\nPlease keep the taps closed during the repairs.',
    type: 'PLANNED_WORK',
    eventDate: '2026-12-28',
    publishedAt: '2026-12-19T09:30:00Z',
    readCount: 4,
    readInSeed: false,
  },
  {
    id: 5,
    title: 'New intercom system',
    content:
      'The old intercom at the main entrance was replaced. Each apartment received two new access tags; ' +
      'collect them from the administrator during office hours (Tuesday and Thursday, 18:00–20:00).',
    type: 'BUILDING_CHANGE',
    eventDate: '2026-12-15',
    publishedAt: '2026-12-15T16:00:00Z',
    readCount: 11,
    readInSeed: false,
  },
  {
    id: 4,
    title: 'Winter holidays: office hours',
    content:
      'Between 24 December and 4 January the administrator’s office is closed. For emergencies ' +
      '(water leaks, the elevator, electrical faults) use the issue reports in the app.',
    type: 'ANNOUNCEMENT',
    eventDate: null,
    publishedAt: '2026-12-10T08:00:00Z',
    readCount: 15,
    readInSeed: true,
  },
  {
    id: 3,
    title: 'Elevator inspection',
    content: 'The ISCIR inspection of the elevator takes place on 5 December. The elevator will be out of use from 09:00 to 12:00.',
    type: 'PLANNED_WORK',
    eventDate: '2026-12-05',
    publishedAt: '2026-11-30T10:00:00Z',
    readCount: 18,
    readInSeed: true,
  },
  {
    id: 2,
    title: 'Bicycle room in the basement',
    content:
      'The storage room next to the boiler room is now a bicycle room. Bicycles may no longer be kept on the ' +
      'stairs or in the hallways, as required by the fire safety rules.',
    type: 'BUILDING_CHANGE',
    eventDate: null,
    publishedAt: '2026-11-12T12:00:00Z',
    readCount: 20,
    readInSeed: true,
  },
  {
    id: 1,
    title: 'Welcome to Qvorum',
    content:
      'From now on, announcements, maintenance bills and issue reports are in the Qvorum app instead of the ' +
      'WhatsApp group. Please confirm that you read each announcement.',
    type: 'ANNOUNCEMENT',
    eventDate: null,
    publishedAt: '2026-11-01T08:00:00Z',
    readCount: 22,
    readInSeed: true,
  },
]

function readsOf(userId: number): Set<number> {
  let reads = mockDb.announcementReads.get(userId)
  if (!reads) mockDb.announcementReads.set(userId, (reads = new Set()))
  return reads
}

/** What the API returns for this user: their own read state, and the count including mock confirmations. */
function toAnnouncement({ readInSeed, ...seed }: SeedAnnouncement, userId: number): Announcement {
  const extraReads = [...mockDb.announcementReads.values()].filter((ids) => ids.has(seed.id)).length
  return { ...seed, read: readInSeed || readsOf(userId).has(seed.id), readCount: seed.readCount + extraReads }
}

export const announcementHandlers = [
  // List, newest first, optionally one type
  http.get(apiUrl('/announcements'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user

    const type = new URL(request.url).searchParams.get('type')
    if (type && !ANNOUNCEMENT_TYPES.includes(type as AnnouncementType)) {
      return apiError(400, 'Unknown announcement type.')
    }
    const list = ANNOUNCEMENTS.filter((a) => !type || a.type === type)
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
      .map((a) => toAnnouncement(a, user.id))
    return HttpResponse.json(list)
  }),

  // Details
  http.get(apiUrl('/announcements/:id'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user

    const found = ANNOUNCEMENTS.find((a) => a.id === Number(params.id))
    return found ? HttpResponse.json(toAnnouncement(found, user.id)) : apiError(404, 'Announcement not found.')
  }),

  // Confirm reading (RESIDENT only; a second call changes nothing)
  http.post(apiUrl('/announcements/:id/read'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (!user.roles.includes('RESIDENT')) return apiError(403, 'Only residents confirm reading announcements.')

    const found = ANNOUNCEMENTS.find((a) => a.id === Number(params.id))
    if (!found) return apiError(404, 'Announcement not found.')
    if (!found.readInSeed) readsOf(user.id).add(found.id)
    return new HttpResponse(null, { status: 204 })
  }),
]
