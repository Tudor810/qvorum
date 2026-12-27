// The server has these endpoints, so each test says what they answer.
import { strings, type BillItem, type Invoice, type MaintenanceBill, type User } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.billing
const PAGE = '/admin/invoices?month=2026-11'
const president: User = { ...resident, id: 3, roles: ['PRESIDENT'], apartmentId: null }
const water: Invoice = {
  id: 1,
  supplier: 'Aqua',
  number: 'A-1',
  issueDate: '2026-12-02',
  month: '2026-11',
  category: 'Cold water',
  amount: 30000,
  splitMethod: 'CONSUMPTION',
  status: 'VALID',
}
const item = (id: number, amount: number): BillItem => ({
  id,
  billId: 5,
  month: '2026-11',
  apartmentId: id,
  apartmentNumber: String(id),
  lines: [{ category: 'Cold water', splitMethod: 'CONSUMPTION', amount }],
  arrears: 0,
  penalties: 0,
  total: amount,
  dueDate: '2026-12-20',
  status: 'UNPAID',
})
const draft: MaintenanceBill = {
  id: 5,
  month: '2026-11',
  status: 'DRAFT',
  dueDate: '2026-12-20',
  publishedAt: null,
  items: [item(1, 10000), item(2, 20000)],
}
const published: MaintenanceBill = { ...draft, status: 'PUBLISHED', publishedAt: '2026-12-03T10:00:00Z' }

let invoices: Invoice[]
let bill: MaintenanceBill | null
/** The body of the last POST or PUT. */
let sent: unknown
const answer = (body: object, status = 200) =>
  async function ({ request }: { request: Request }) {
    sent = await request.json()
    return HttpResponse.json(body, { status })
  }

beforeEach(() => {
  invoices = [water]
  bill = null
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/invoices', () => HttpResponse.json(invoices)),
    http.get('*/bills/2026-11', () => HttpResponse.json(bill ?? { message: 'x' }, { status: bill ? 200 : 404 })),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('the bill of a month (UC16)', () => {
  it('generates the preview, then publishes it after a confirmation', async () => {
    server.use(
      http.post('*/bills', answer(draft, 201)),
      http.post('*/bills/5/publish', () => HttpResponse.json(published)),
    )
    renderRoutes(routes, PAGE)
    expect(await screen.findByRole('rowheader', { name: 'Aqua' })).toBeInTheDocument()
    await click(t.generate)

    const table = within(await screen.findByRole('group', { name: t.bill }))
    expect(sent).toEqual({ month: '2026-11' })
    expect(table.getAllByRole('row').at(-1)).toHaveTextContent(/RON\s300\.00/)
    await click(t.publish)
    await click(t.confirmPublish)

    expect(await screen.findByText(t.published)).toBeInTheDocument()
    // Nothing can be changed any more.
    for (const name of [t.generateAgain, t.publish, t.deleteInvoice('Aqua, A-1')]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('link', { name: t.add })).not.toBeInTheDocument()
  })

  it('says which apartments have no readings (422)', async () => {
    const message = 'Some apartments have no meter readings.'
    server.use(http.post('*/bills', answer({ message, apartments: ['4', '12'] }, 422)))
    renderRoutes(routes, PAGE)
    await click(t.generate)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).toHaveTextContent(t.missingReadings('4, 12'))
  })

  it('offers to generate again when something changed since the preview (409)', async () => {
    const message = 'Something changed since the preview. Generate the bill again.'
    bill = draft
    server.use(http.post('*/bills/5/publish', () => HttpResponse.json({ message }, { status: 409 })))
    renderRoutes(routes, PAGE)
    await click(t.publish)
    await click(t.confirmPublish)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(await screen.findByRole('button', { name: t.generateAgain })).toBeEnabled()
  })

  it('shows the published bill when it was published in another tab (409)', async () => {
    bill = draft
    renderRoutes(routes, PAGE)
    await screen.findByRole('button', { name: t.generateAgain })
    bill = published
    server.use(http.post('*/bills', answer({ message: 'This month is already published.' }, 409)))
    await click(t.generateAgain)
    expect(await screen.findByText(t.billStatuses.PUBLISHED)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('This month is already published.')
  })

  it('cannot be generated without invoices', async () => {
    invoices = []
    renderRoutes(routes, PAGE)
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t.generate })).toBeDisabled()
  })
})

describe('invoices (UC16)', () => {
  it('adds one for the chosen month, above the threshold', async () => {
    const saved: Invoice = { ...water, id: 2, supplier: 'Gaz SA', status: 'PENDING_APPROVAL' }
    server.use(http.post('*/invoices', answer(saved, 201)))
    const { router } = renderRoutes(routes, PAGE)
    await userEvent.click(await screen.findByRole('link', { name: t.add }))
    await click(strings.common.save)
    expect(screen.getByText(t.amountInvalid)).toBeInTheDocument()
    expect(screen.getByLabelText(t.supplier)).toHaveFocus()

    await userEvent.type(screen.getByLabelText(t.supplier), ' Gaz SA ')
    await userEvent.type(screen.getByLabelText(t.number), 'G-7')
    await userEvent.type(screen.getByLabelText(t.issueDate), '2026-12-01')
    await userEvent.type(screen.getByLabelText(t.amount), '7500,5')
    await userEvent.selectOptions(screen.getByLabelText(t.split), 'CONSUMPTION')
    await userEvent.selectOptions(screen.getByLabelText(t.category), 'Gas')
    invoices = [saved, water]
    await click(strings.common.save)

    expect(await screen.findByText(t.savedPending)).toBeInTheDocument()
    expect(sent).toEqual({
      supplier: 'Gaz SA',
      number: 'G-7',
      issueDate: '2026-12-01',
      month: '2026-11',
      category: 'Gas',
      amount: 750050,
      splitMethod: 'CONSUMPTION',
    })
    expect(router.state.location.search).toBe('?month=2026-11')
    expect(router.state.location.state).toBeNull() // a refresh does not show the message again
    expect(await screen.findByText(t.statuses.PENDING_APPROVAL)).toBeInTheDocument()
  })

  it('edits one, and shows why the server refuses (409)', async () => {
    const message = 'The bill for this month is already published.'
    server.use(http.put('*/invoices/1', answer({ message }, 409)))
    renderRoutes(routes, '/admin/invoices/1/edit')
    const amount = await screen.findByLabelText(t.amount)
    expect(amount).toHaveValue('300.00')
    await userEvent.clear(amount)
    await userEvent.type(amount, '310')
    await click(strings.common.save)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(sent).toMatchObject({ amount: 31000, category: 'Cold water' })
  })

  it('says when the invoice does not exist', async () => {
    renderRoutes(routes, '/admin/invoices/99/edit')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })

  it('deletes one, and the preview goes with it', async () => {
    bill = draft
    server.use(http.delete('*/invoices/1', () => new HttpResponse(null, { status: 204 })))
    renderRoutes(routes, PAGE)
    await click(t.deleteInvoice('Aqua, A-1'))
    await click(strings.common.delete)
    expect(await screen.findByText(t.deleted)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: t.bill })).not.toBeInTheDocument()
    expect(screen.getByText(t.empty)).toBeInTheDocument()
  })
})

describe('invoices and bill for the president', () => {
  beforeEach(() => {
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(president)),
      http.get('*/approvals', () => HttpResponse.json([])),
    )
  })

  it('shows the invoices and a draft bill, without any button', async () => {
    bill = draft
    renderRoutes(routes, '/president/invoices?month=2026-11')
    expect(await screen.findByRole('rowheader', { name: 'Aqua' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: t.bill })).toHaveTextContent(/RON\s300\.00/)
    expect(screen.getByText(t.billStatuses.DRAFT)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: t.add })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: t.actions })).not.toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
  })

  it('says when the month has no bill, without how to make one', async () => {
    renderRoutes(routes, '/president/invoices?month=2026-11')
    expect(await screen.findByText(t.noBill)).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryAllByRole('button')).toEqual([])
  })
})
