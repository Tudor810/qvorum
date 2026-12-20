// Mocks for UC10 – Report an issue and track its status (the server does not implement them yet).
// Every resident starts with the three sample issues below; new reports are added on top.
// To try the error paths:
//   - a photo over 5 MB gives 413 (the form checks it first, so this only shows if that check is skipped);
//   - /issues/999 gives 404; /issues/998 gives 403 (another apartment's issue).
import {
  ISSUE_CATEGORIES,
  PHOTO_MAX_BYTES,
  type IssueCategory,
  type IssueReport,
  type ServiceCompany,
  type User,
} from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

const PLUMBER: ServiceCompany = {
  id: 1,
  name: 'AquaFix Instal SRL',
  domain: 'PLUMBING',
  email: 'office@aquafix.test',
  phone: '+40 264 555 101',
}

/** Apartment number shown on the mock issues (the real User has only the apartment id). */
const APARTMENT = '12'

function seedIssues(): IssueReport[] {
  return [
    {
      id: 103,
      apartmentNumber: APARTMENT,
      category: 'ELEVATOR',
      description: 'The lift stops between the 4th and 5th floor and the doors do not open for a few seconds.',
      photoUrl: null,
      status: 'NEW',
      serviceCompany: null,
      createdAt: '2026-12-18T17:20:00Z',
      history: [{ status: 'NEW', comment: null, changedAt: '2026-12-18T17:20:00Z' }],
    },
    {
      id: 102,
      apartmentNumber: APARTMENT,
      category: 'PLUMBING',
      description: 'Water is leaking from the ceiling of the bathroom, probably from the riser pipe.',
      photoUrl: null,
      status: 'IN_PROGRESS',
      serviceCompany: PLUMBER,
      createdAt: '2026-12-10T08:45:00Z',
      history: [
        { status: 'NEW', comment: null, changedAt: '2026-12-10T08:45:00Z' },
        {
          status: 'IN_PROGRESS',
          comment: 'AquaFix will come on Monday between 10:00 and 12:00.',
          changedAt: '2026-12-11T09:10:00Z',
        },
      ],
    },
    {
      id: 101,
      apartmentNumber: APARTMENT,
      category: 'ELECTRICAL',
      description: 'The light on the 2nd floor landing does not turn on.',
      photoUrl: null,
      status: 'RESOLVED',
      serviceCompany: null,
      createdAt: '2026-11-20T19:00:00Z',
      history: [
        { status: 'NEW', comment: null, changedAt: '2026-11-20T19:00:00Z' },
        { status: 'IN_PROGRESS', comment: null, changedAt: '2026-11-21T08:00:00Z' },
        { status: 'RESOLVED', comment: 'The bulb and the motion sensor were replaced.', changedAt: '2026-11-22T15:30:00Z' },
      ],
    },
  ]
}

function issuesOf(user: User): IssueReport[] {
  let issues = mockDb.issues.get(user.id)
  if (!issues) mockDb.issues.set(user.id, (issues = seedIssues()))
  return issues
}

let nextId = 1000

/** A data: URL, so the photo can be shown without a file server (works in the browser and in tests). */
async function toDataUrl(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${file.type || 'image/jpeg'};base64,${btoa(binary)}`
}

export const issueHandlers = [
  // My issues, newest first
  http.get(apiUrl('/issues'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const list = [...issuesOf(user)].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return HttpResponse.json(list)
  }),

  // Details
  http.get(apiUrl('/issues/:id'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (params.id === '998') return apiError(403, 'You can only see the issues of your apartment.')
    const issue = issuesOf(user).find((i) => i.id === Number(params.id))
    return issue ? HttpResponse.json(issue) : apiError(404, 'Issue not found.')
  }),

  // Report an issue (multipart: category, description, photo?)
  http.post(apiUrl('/issues'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (!user.roles.includes('RESIDENT')) return apiError(403, 'Only residents report issues.')

    const form = await request.formData()
    const category = form.get('category')
    const description = String(form.get('description') ?? '').trim()
    // Checked by shape, not instanceof File: in the tests the parsed upload is a different File class.
    const entry = form.get('photo')
    const photo = typeof entry === 'object' && entry !== null && entry.size > 0 ? entry : null

    if (!ISSUE_CATEGORIES.includes(category as IssueCategory)) {
      return apiError(400, 'Invalid data.', { category: 'Choose a category.' })
    }
    if (!description) return apiError(400, 'The description is required.', { description: 'The description is required.' })
    if (photo && photo.size > PHOTO_MAX_BYTES) return apiError(413, 'The photo is larger than 5 MB.')

    const now = new Date().toISOString()
    const issue: IssueReport = {
      id: nextId++,
      apartmentNumber: APARTMENT,
      category: category as IssueCategory,
      description,
      photoUrl: photo ? await toDataUrl(photo) : null,
      status: 'NEW',
      serviceCompany: null,
      createdAt: now,
      history: [{ status: 'NEW', comment: null, changedAt: now }],
    }
    issuesOf(user).push(issue)
    return HttpResponse.json(issue, { status: 201 })
  }),
]
