// The server has these endpoints, so each test says what they answer. The votes come from the UC9 mock.
import { strings, type ApprovalRequest, type User } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.approvals
const nav = strings.presidentNav
const president: User = { ...resident, id: 3, firstName: 'Elena', roles: ['PRESIDENT'], apartmentId: null }
const base = { status: 'PENDING', reason: null, createdAt: '2026-12-20T10:00:00Z', decidedAt: null } as const
const expense: ApprovalRequest = {
  ...base,
  id: 1,
  type: 'EXPENSE',
  voteResults: null,
  invoice: {
    id: 9,
    supplier: 'Lift SRL',
    number: 'F-12',
    issueDate: '2026-12-10',
    month: '2026-12',
    category: 'Lift repair',
    amount: 750000,
    splitMethod: 'SHARE',
    status: 'PENDING_APPROVAL',
  },
}
const voteResult: ApprovalRequest = {
  ...base,
  id: 2,
  type: 'VOTE_RESULT',
  invoice: null,
  voteResults: {
    voteId: 5, // "Repainting the staircase" in the mock
    eligible: 4,
    ballots: 3,
    turnout: 75,
    thresholdMet: true,
    options: [{ id: 51, text: 'Yes', ballots: 3, percent: 100 }],
    status: 'CLOSED',
  },
}
const LIFT = 'Lift SRL, F-12'
const VOTE = 'Repainting the staircase'

let requests: ApprovalRequest[]
/** The body of the last decision. */
let sent: unknown

beforeEach(() => {
  requests = [voteResult, expense]
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(president)),
    http.get('*/approvals', ({ request }) => {
      const status = new URL(request.url).searchParams.get('status')
      return HttpResponse.json(requests.filter((r) => r.status === status))
    }),
    http.put('*/approvals/:id', async ({ request, params }) => {
      const body = (await request.json()) as { decision: 'APPROVED' | 'REJECTED'; reason: string | null }
      sent = { id: params.id, ...body }
      const decided = { status: body.decision, reason: body.reason, decidedAt: '2026-12-21T10:00:00Z' }
      requests = requests.map((r) => (r.id === Number(params.id) ? { ...r, ...decided } : r))
      return HttpResponse.json(requests.find((r) => r.id === Number(params.id)))
    }),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const card = async (name: string) =>
  within((await screen.findByRole('heading', { name })).closest('li') as HTMLElement)

describe('approvals (UC22)', () => {
  it('is the president’s first page and shows what each request is about', async () => {
    const { router } = renderRoutes(routes, '/')
    const lift = await card(LIFT)
    expect(router.state.location.pathname).toBe('/president')
    expect(lift.getByRole('row', { name: /Amount RON\s7,500\.00/ })).toBeInTheDocument()
    expect((await card(VOTE)).getByText('Yes')).toBeInTheDocument()
    expect(screen.getByLabelText(t.pendingCount(2))).toBeInTheDocument()
  })

  it('approves after a confirmation; the request leaves the list and the menu count', async () => {
    renderRoutes(routes, '/president')
    await click(t.approveNamed(LIFT))
    expect(sent).toBeUndefined()
    await userEvent.click((await card(LIFT)).getByRole('button', { name: t.approve }))

    expect(await screen.findByText(t.approved(LIFT))).toHaveFocus()
    expect(sent).toEqual({ id: '1', decision: 'APPROVED', reason: null })
    expect(screen.queryByRole('heading', { name: LIFT })).not.toBeInTheDocument()
    expect(screen.getByLabelText(t.pendingCount(1))).toBeInTheDocument()
  })

  it('needs a reason to reject, then shows it in the past decisions', async () => {
    renderRoutes(routes, '/president')
    await click(t.rejectNamed(VOTE))
    const form = within(await screen.findByRole('form', { name: t.rejectNamed(VOTE) }))
    await userEvent.type(form.getByLabelText(t.reason), '  ')
    await userEvent.click(form.getByRole('button', { name: t.reject }))
    expect(form.getByText(t.reasonRequired)).toBeInTheDocument()
    expect(sent).toBeUndefined()

    await userEvent.type(form.getByLabelText(t.reason), 'Too few options.')
    await userEvent.click(form.getByRole('button', { name: t.reject }))
    expect(await screen.findByText(t.rejected(VOTE))).toBeInTheDocument()
    expect(sent).toEqual({ id: '2', decision: 'REJECTED', reason: 'Too few options.' })

    await userEvent.click(screen.getByRole('link', { name: nav.decisions }))
    const decided = await card(VOTE)
    expect(decided.getByText(`${t.reasonGiven}: Too few options.`)).toBeInTheDocument()
    expect(decided.getByText(t.statuses.REJECTED)).toBeInTheDocument()
  })

  it('refreshes the list when the request was already decided (409)', async () => {
    const message = 'This request is already decided.'
    renderRoutes(routes, '/president')
    await click(t.approveNamed(LIFT))
    requests = [voteResult]
    server.use(http.put('*/approvals/1', () => HttpResponse.json({ message }, { status: 409 })))
    await userEvent.click((await card(LIFT)).getByRole('button', { name: t.approve }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(await screen.findByLabelText(t.pendingCount(1))).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: LIFT })).not.toBeInTheDocument()
  })

  it('keeps the request and the reason when the server fails', async () => {
    server.use(http.put('*/approvals/1', () => HttpResponse.json({ message: 'Broken.' }, { status: 500 })))
    renderRoutes(routes, '/president')
    await click(t.rejectNamed(LIFT))
    await userEvent.type(screen.getByLabelText(t.reason), 'Too expensive')
    await userEvent.click((await card(LIFT)).getByRole('button', { name: t.reject }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken.')
    expect(screen.getByLabelText(t.reason)).toHaveValue('Too expensive')
  })

  it('says when nothing is waiting', async () => {
    requests = []
    renderRoutes(routes, '/president')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
  })
})

describe('the president’s menu', () => {
  it('links to the resident pages and back only when they have an apartment', async () => {
    const page = renderRoutes(routes, '/president')
    await screen.findByRole('heading', { name: LIFT })
    expect(screen.queryByRole('link', { name: nav.myApartment })).not.toBeInTheDocument()
    page.unmount()

    server.use(
      http.get('*/auth/me', () => HttpResponse.json({ ...president, roles: ['PRESIDENT', 'RESIDENT'], apartmentId: 2 })),
    )
    const { router } = renderRoutes(routes, '/president')
    await userEvent.click(await screen.findByRole('link', { name: nav.myApartment }))
    await userEvent.click(await screen.findByRole('link', { name: strings.residentNav.approvals }))
    expect(router.state.location.pathname).toBe('/president')
  })

  it.each([
    ['a resident', resident, '/home'],
    ['the administrator', administrator, '/admin'],
  ])('is not for %s', async (_, user, home) => {
    server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
    const { router } = renderRoutes(routes, '/president')
    await screen.findByRole('navigation')
    expect(router.state.location.pathname).toBe(home)
  })
})
