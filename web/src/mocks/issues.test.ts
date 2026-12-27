// @vitest-environment node
// The multipart path of UC10, end to end in Node (jsdom cannot do it, see src/test/setup.ts):
// the shared reportIssue() builds the form, the mock in ./issues.ts reads it.
import { ApiError, createApiClient, getMyIssues, reportIssue, type IssueReport, type User } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../test/server'
import { resident } from '../test/fixtures'

const api = createApiClient({ baseUrl: 'http://api.test', getToken: () => 'jwt-1' })
const jpeg = (size: number) => new File([new Uint8Array(size)], 'leak.jpg', { type: 'image/jpeg' })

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

describe('GET /issues (mock)', () => {
  it('gives a president who is also a resident only their own issues in "my issues"', async () => {
    const president: User = { ...resident, roles: ['RESIDENT', 'PRESIDENT'] }
    server.use(http.get('*/auth/me', () => HttpResponse.json(president)))

    const wholeBuilding = await api.get<IssueReport[]>('/issues')
    expect(wholeBuilding.some((i) => i.apartmentNumber === '99')).toBe(true)
    const mine = await getMyIssues(api)
    expect(mine).toHaveLength(wholeBuilding.length - 1)
    expect(mine.some((i) => i.apartmentNumber === '99')).toBe(false)
  })
})

describe('POST /issues (mock)', () => {
  it('saves the report with its photo, as NEW, first in "my issues"', async () => {
    const issue = await reportIssue(api, { category: 'PLUMBING', description: ' Leak ', photo: jpeg(2000) })

    expect(issue).toMatchObject({ category: 'PLUMBING', description: 'Leak', status: 'NEW' })
    expect(issue.photoUrl).toMatch(/^data:image\/jpeg;base64,/)
    expect(issue.history).toEqual([{ status: 'NEW', comment: null, changedAt: issue.createdAt }])
    expect((await getMyIssues(api))[0].id).toBe(issue.id)
  })

  it('accepts a report without a photo', async () => {
    const issue = await reportIssue(api, { category: 'OTHER', description: 'Graffiti on the door', photo: null })
    expect(issue.photoUrl).toBeNull()
  })

  it('refuses a missing description (400) and a photo over 5 MB (413)', async () => {
    expect(await statusOf(reportIssue(api, { category: 'OTHER', description: '  ', photo: null }))).toBe(400)
    expect(
      await statusOf(reportIssue(api, { category: 'OTHER', description: 'x', photo: jpeg(5 * 1024 * 1024 + 1) })),
    ).toBe(413)
  })
})
