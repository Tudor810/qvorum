// Mocks for UC10 – Report an issue and track its status (only for the tests: the server has them).
// Every resident starts with the three sample issues below; new reports are added on top.
// In the browser, a new report moves to IN_PROGRESS after a few seconds, as if the administrator had handled
// it, and the resident gets a live ISSUE_UPDATE notification (UC4).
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
import { toDataUrl, uploadedFile } from './files'
import { notify } from './notifications'
import { APARTMENT_NUMBER, apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

const PLUMBER: ServiceCompany = {
  id: 1,
  name: 'AquaFix Instal SRL',
  domain: 'PLUMBING',
  email: 'office@aquafix.test',
  phone: '+40 264 555 101',
}

function seedIssues(): IssueReport[] {
  const apartmentNumber = APARTMENT_NUMBER
  return [
    {
      id: 103,
      apartmentNumber,
      category: 'ELEVATOR',
      description: 'The elevator stops between the 4th and 5th floor and the doors do not open for a few seconds.',
      photoUrl: null,
      status: 'NEW',
      serviceCompany: null,
      createdAt: '2026-12-18T17:20:00Z',
      history: [{ status: 'NEW', comment: null, changedAt: '2026-12-18T17:20:00Z' }],
    },
    {
      id: 102,
      apartmentNumber,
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
      apartmentNumber,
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

const HANDLED_AFTER_MS = 10_000

/** What the administrator does in UC17: takes the issue over, which notifies the resident. */
export function startWorkOn(user: User, issue: IssueReport) {
  const comment = 'We received your report and scheduled the repair.'
  issue.status = 'IN_PROGRESS'
  issue.history.push({ status: 'IN_PROGRESS', comment, changedAt: new Date().toISOString() })
  notify(user.id, {
    type: 'ISSUE_UPDATE',
    title: 'Your issue report is in progress',
    message: comment,
    referenceId: issue.id,
  })
}

export const issueHandlers = [
  // Issues, newest first: the user's own; for a president without ?mine=true, the neighbours' too
  http.get(apiUrl('/issues'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const ownOnly = !user.roles.includes('PRESIDENT') || new URL(request.url).searchParams.get('mine') === 'true'
    const neighbours: IssueReport[] = ownOnly ? [] : [{ ...seedIssues()[0], id: 998, apartmentNumber: '99' }]
    const list = [...issuesOf(user), ...neighbours].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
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
    const photo = uploadedFile(form.get('photo'))

    if (!ISSUE_CATEGORIES.includes(category as IssueCategory)) {
      return apiError(400, 'Invalid data.', { category: 'Choose a category.' })
    }
    if (!description) return apiError(400, 'The description is required.', { description: 'The description is required.' })
    if (photo && photo.size > PHOTO_MAX_BYTES) return apiError(413, 'The photo is larger than 5 MB.')

    const now = new Date().toISOString()
    const issue: IssueReport = {
      id: nextId++,
      apartmentNumber: APARTMENT_NUMBER,
      category: category as IssueCategory,
      description,
      photoUrl: photo ? await toDataUrl(photo) : null,
      status: 'NEW',
      serviceCompany: null,
      createdAt: now,
      history: [{ status: 'NEW', comment: null, changedAt: now }],
    }
    issuesOf(user).push(issue)
    // Not in the tests: they call startWorkOn() themselves.
    if (import.meta.env.MODE !== 'test') setTimeout(() => startWorkOn(user, issue), HANDLED_AFTER_MS)
    return HttpResponse.json(issue, { status: 201 })
  }),
]
