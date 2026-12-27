// The issues come from the UC10 mock (src/mocks/issues.ts: 103 new elevator, 102 plumbing in progress, 101 resolved).
// The server has the other endpoints, so each test says what they answer.
import { strings, type IssueReport, type ServiceCompany, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.issueManagement
const i = strings.issues
const president: User = { ...resident, id: 3, roles: ['PRESIDENT'], apartmentId: null }
const lift: ServiceCompany = { id: 7, name: 'Lift SRL', domain: 'ELEVATOR', email: 'lift@example.test', phone: '0264555102' }
const plumber: ServiceCompany = { ...lift, id: 8, name: 'AquaFix', domain: 'PLUMBING' }
const newIssue: IssueReport = {
  id: 103,
  apartmentNumber: '1',
  category: 'ELEVATOR',
  description: 'The elevator stops.',
  photoUrl: null,
  status: 'NEW',
  serviceCompany: null,
  createdAt: '2026-12-18T17:20:00Z',
  history: [{ status: 'NEW', comment: null, changedAt: '2026-12-18T17:20:00Z' }],
}
const started: IssueReport = {
  ...newIssue,
  status: 'IN_PROGRESS',
  serviceCompany: lift,
  history: [
    ...newIssue.history,
    { status: 'IN_PROGRESS', comment: 'Assigned to Lift SRL.', changedAt: '2026-12-19T08:00:00Z' },
  ],
}

/** The body of the last POST or PUT. */
let sent: unknown
const answer = (body: object, status = 200) =>
  async function ({ request }: { request: Request }) {
    sent = await request.json()
    return HttpResponse.json(body, { status })
  }

beforeEach(() => {
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/service-companies', () => HttpResponse.json([plumber, lift])),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('the issue table (UC17)', () => {
  it('asks the server for the chosen filters and keeps them in the address', async () => {
    const queries: string[] = []
    server.use(
      http.get('*/issues', ({ request }) => {
        queries.push(new URL(request.url).search)
        return HttpResponse.json(queries.length === 1 ? [newIssue] : [])
      }),
    )
    const { router } = renderRoutes(routes, '/admin/issues')
    expect(await screen.findByRole('rowheader', { name: 'Elevator, apartment 1' })).toBeInTheDocument()

    await userEvent.selectOptions(screen.getByLabelText(t.status), 'RESOLVED')
    await userEvent.selectOptions(screen.getByLabelText(i.category), 'PLUMBING')
    expect(await screen.findByText(t.emptyFilter)).toBeInTheDocument()
    expect(queries).toEqual(['', '?status=RESOLVED', '?status=RESOLVED&category=PLUMBING'])
    expect(router.state.location.search).toBe('?status=RESOLVED&category=PLUMBING')
  })
})

describe('one issue (UC17)', () => {
  it('assigns a company, with the ones of the same domain first', async () => {
    server.use(http.put('*/issues/103/assignment', answer(started)))
    renderRoutes(routes, '/admin/issues/103')
    await click(t.assign)
    expect(screen.getByText(t.companyRequired)).toBeInTheDocument()

    const select = screen.getByLabelText(t.company)
    expect(within(select).getAllByRole('group').map((g) => g.getAttribute('label'))).toEqual(['Elevator', t.otherCompanies])
    await userEvent.selectOptions(select, 'Lift SRL')
    await userEvent.type(screen.getByLabelText(t.note), ' Call first ')
    await click(t.assign)

    expect(await screen.findByText(t.assigned('Lift SRL'))).toBeInTheDocument()
    expect(sent).toEqual({ serviceCompanyId: 7, note: 'Call first' })
    expect(screen.getByText('Assigned to Lift SRL.')).toBeInTheDocument()
    expect(screen.getByLabelText(t.note)).toHaveValue('') // the form starts again
    expect(screen.getByRole('button', { name: t.resolve })).toBeInTheDocument()
  })

  it('changes nothing when the email to the company fails (502)', async () => {
    const message = 'The email to the company could not be sent.'
    server.use(http.put('*/issues/103/assignment', answer({ message }, 502)))
    renderRoutes(routes, '/admin/issues/103')
    await userEvent.selectOptions(await screen.findByLabelText(t.company), 'Lift SRL')
    await userEvent.type(screen.getByLabelText(t.note), 'Call first')
    await click(t.assign)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByLabelText(t.note)).toHaveValue('Call first')
    expect(screen.getByRole('button', { name: t.start })).toBeInTheDocument()
  })

  it('resolves an issue in progress; then nothing more can be changed', async () => {
    const history = [...started.history, { status: 'RESOLVED', comment: 'Fixed.', changedAt: '2026-12-20T08:00:00Z' }]
    server.use(http.put('*/issues/102/status', answer({ ...started, id: 102, status: 'RESOLVED', history })))
    renderRoutes(routes, '/admin/issues/102')
    await userEvent.type(await screen.findByLabelText(t.comment), 'Fixed.')
    await click(t.resolve)
    expect(await screen.findByText(t.statusChanged)).toBeInTheDocument()
    expect(sent).toEqual({ status: 'RESOLVED', comment: 'Fixed.' })
    expect(screen.queryByRole('button', { name: t.resolve })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.assign })).not.toBeInTheDocument()
  })

  it('shows the current state when the issue was changed meanwhile (409)', async () => {
    const message = 'This status change is not allowed.'
    renderRoutes(routes, '/admin/issues/103')
    await screen.findByRole('button', { name: t.start })
    server.use(
      http.put('*/issues/103/status', answer({ message }, 409)),
      http.get('*/issues/103', () => HttpResponse.json(started)),
    )
    await click(t.start)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(await screen.findByRole('button', { name: t.resolve })).toBeInTheDocument()
  })

  it('says when the issue is not in the selected association', async () => {
    renderRoutes(routes, '/admin/issues/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })
})

describe('service companies (UC17)', () => {
  it('adds one after checking the form, and keeps the list in order', async () => {
    const added = { ...lift, id: 9, name: 'Electro' }
    server.use(http.post('*/service-companies', answer(added, 201)))
    renderRoutes(routes, '/admin/issues')
    await screen.findByRole('rowheader', { name: 'AquaFix' })
    await click(t.addCompany)
    const form = within(screen.getByRole('form', { name: t.addCompany }))
    await userEvent.click(form.getByRole('button', { name: strings.common.save }))
    expect(form.getByText(t.nameRequired)).toBeInTheDocument()

    await userEvent.type(form.getByLabelText(t.name), 'Electro')
    await userEvent.selectOptions(form.getByLabelText(t.domain), 'ELECTRICAL')
    await userEvent.type(form.getByLabelText(t.email), 'office@electro.test')
    await userEvent.type(form.getByLabelText(t.phone), '0264555103')
    await userEvent.click(form.getByRole('button', { name: strings.common.save }))

    expect(await screen.findByText(t.companySaved('Electro'))).toBeInTheDocument()
    expect(sent).toEqual({ name: 'Electro', domain: 'ELECTRICAL', email: 'office@electro.test', phone: '0264555103' })
    const table = within(screen.getByRole('group', { name: t.companies }))
    expect(table.getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['AquaFix', 'Electro', 'Lift SRL'])
    expect(screen.queryByRole('form', { name: t.addCompany })).not.toBeInTheDocument()
  })

  it('edits one', async () => {
    server.use(http.put('*/service-companies/8', answer({ ...plumber, phone: '0722123456' })))
    renderRoutes(routes, '/admin/issues')
    await click(t.editCompany('AquaFix'))
    const form = within(screen.getByRole('form', { name: t.editCompany('AquaFix') }))
    await userEvent.clear(form.getByLabelText(t.phone))
    await userEvent.type(form.getByLabelText(t.phone), '0722123456')
    await userEvent.click(form.getByRole('button', { name: strings.common.save }))
    expect(await screen.findByRole('cell', { name: '0722123456' })).toBeInTheDocument()
    expect(sent).toMatchObject({ name: 'AquaFix', phone: '0722123456' })
  })

  it('deletes one, unless it has issues in progress (409)', async () => {
    const message = 'The company has issues in progress.'
    server.use(
      http.delete('*/service-companies/7', () => new HttpResponse(null, { status: 204 })),
      http.delete('*/service-companies/8', () => HttpResponse.json({ message }, { status: 409 })),
    )
    renderRoutes(routes, '/admin/issues')
    await click(t.deleteCompany('AquaFix'))
    await click(strings.common.delete)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('rowheader', { name: 'AquaFix' })).toBeInTheDocument()

    await click(t.deleteCompany('Lift SRL'))
    await click(strings.common.delete)
    expect(await screen.findByText(t.companyDeleted('Lift SRL'))).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('rowheader', { name: 'Lift SRL' })).not.toBeInTheDocument())
  })
})

describe('issues for the president', () => {
  beforeEach(() => {
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(president)),
      http.get('*/approvals', () => HttpResponse.json([])),
      // The server refuses the president here, so the pages must not ask.
      http.get('*/service-companies', () => HttpResponse.json({ message: 'Not for the president.' }, { status: 403 })),
      http.get('*/issues', () => HttpResponse.json([started])),
      http.get('*/issues/103', () => HttpResponse.json(started)),
      http.get('*/issues/999', () => HttpResponse.json({ message: 'x' }, { status: 404 })),
    )
  })

  it('opens an issue from the list, without any button to change it', async () => {
    const { router } = renderRoutes(routes, '/president/issues')
    await userEvent.click(await screen.findByRole('link', { name: 'Elevator, apartment 1' }))
    expect(await screen.findByText('The elevator stops.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/president/issues/103')
    expect(screen.getByText('Assigned to Lift SRL.')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: new RegExp(t.backToList) }))
    expect(await screen.findByRole('group', { name: t.title })).toBeInTheDocument()
    expect(screen.queryByText(t.companies)).not.toBeInTheDocument()
  })

  it('says when the issue does not exist', async () => {
    renderRoutes(routes, '/president/issues/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(i.notFound)
  })
})
