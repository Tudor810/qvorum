// The server has these endpoints, so each test says what they answer.
import { strings, type ArrearsRow, type BillItem, type Receipt, type User } from '@qvorum/shared'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.arrears
const DAY = '2026-12-25'
const president: User = { ...resident, id: 3, roles: ['PRESIDENT'], apartmentId: null }
const row: ArrearsRow = {
  apartmentId: 2,
  apartmentNumber: '1',
  residentName: 'Ana Popescu',
  amountDue: 60000,
  daysLate: 66,
  penalties: 1500,
  total: 61500,
}
const bill = (id: number, month: string, total: number, penalties: number): BillItem => ({
  id,
  billId: id,
  month,
  apartmentId: 2,
  apartmentNumber: '1',
  lines: [],
  arrears: 0,
  penalties,
  total,
  dueDate: `${month}-20`,
  status: 'UNPAID',
})
const late = [bill(21, '2026-09', 30900, 900), bill(22, '2026-10', 30600, 600)]
/** The newest unpaid one: not late yet, and its printed total includes the late ones. */
const newest = { ...bill(23, '2026-11', 91000, 1200), arrears: 60000 }
const receipt: Receipt = {
  receiptNumber: 'R-7',
  associationName: 'Bloc M3',
  fiscalCode: '123',
  apartmentNumber: '1',
  payerName: 'Ana Popescu',
  month: '2026-11',
  amount: 91000,
  method: 'CASH',
  paidAt: '2026-12-20T10:00:00Z',
}

let bills: BillItem[]
/** The body of the last cash payment. */
let sent: unknown

beforeEach(() => {
  bills = [newest, ...late]
  sent = undefined
  tokenStore.set('jwt-1')
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/arrears', ({ request }) =>
      HttpResponse.json(new URL(request.url).searchParams.get('date') === DAY ? [row] : []),
    ),
    http.get('*/arrears/2', () => HttpResponse.json(late)),
    http.get('*/apartments', () =>
      HttpResponse.json([
        { id: 2, number: '1', residentName: 'Ana Popescu' },
        { id: 5, number: '4', residentName: null },
      ]),
    ),
    http.get('*/apartments/2/bills', () => HttpResponse.json(bills)),
    http.get('*/payments/7/receipt', () => HttpResponse.json(receipt)),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

describe('arrears (UC19)', () => {
  it('shows the apartments at the chosen day and keeps the day when one is opened', async () => {
    const { router } = renderRoutes(routes, '/admin/arrears?date=2026-01-01')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(t.date), { target: { value: DAY } })
    await userEvent.click(await screen.findByRole('link', { name: t.openFor('1') }))
    expect(router.state.location.pathname + router.state.location.search).toBe(`/admin/arrears/2?date=${DAY}`)

    const table = within(await screen.findByRole('group', { name: t.byMonth }))
    expect(table.getByRole('row', { name: /September 2026 RON\s309\.00 RON\s300\.00 RON\s9\.00/ })).toBeInTheDocument()
    expect(table.getByRole('row', { name: /^Total RON\s615\.00/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: new RegExp(t.backToList) }))
    expect(router.state.location.pathname + router.state.location.search).toBe(`/admin/arrears?date=${DAY}`)
  })

  it('records a cash payment for the newest unpaid bill, then shows the receipt', async () => {
    server.use(
      http.post('*/payments/cash', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json({ id: 7 }, { status: 201 })
      }),
    )
    renderRoutes(routes, `/admin/arrears/2?date=${DAY}`)
    fireEvent.change(await screen.findByLabelText(t.paidOn), { target: { value: '' } })
    await click(t.record)
    expect(screen.getByText(t.paidOnRequired)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(t.paidOn), { target: { value: '2026-12-20' } })
    await click(t.record)
    expect(screen.getByRole('group', { name: /RON\s910\.00/ })).toBeInTheDocument()
    expect(sent).toBeUndefined()
    await click(t.confirmRecord)

    expect(await screen.findByRole('heading', { name: strings.payments.receiptTitle('R-7') })).toBeInTheDocument()
    expect(sent).toEqual({ billItemId: 23, paidAt: new Date(2026, 11, 20, 12).toISOString() })
  })

  it('opens an apartment that is not late, to record a payment before the due date', async () => {
    const early = { ...newest, apartmentId: 5, apartmentNumber: '4', arrears: 0, penalties: 0, total: 20000 }
    server.use(
      http.get('*/arrears/5', () => HttpResponse.json([])),
      http.get('*/apartments/5/bills', () => HttpResponse.json([early])),
    )
    const { router } = renderRoutes(routes, `/admin/arrears?date=${DAY}`)
    const picker = within(await screen.findByRole('form', { name: t.pickTitle }))
    await picker.findByRole('option', { name: '4' })
    await userEvent.click(picker.getByRole('button', { name: t.pickOpen }))
    expect(picker.getByText(t.pickRequired)).toBeInTheDocument()

    await userEvent.selectOptions(picker.getByLabelText(t.apartment), '4')
    await userEvent.click(picker.getByRole('button', { name: t.pickOpen }))
    expect(await screen.findByRole('heading', { name: t.apartmentNamed('4') })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/arrears/5')
    expect(screen.getByText(t.emptyApartment)).toBeInTheDocument()
    expect(screen.getByText(/RON\s200\.00/)).toBeInTheDocument()
  })

  it('refreshes the bills when it was paid meanwhile (409)', async () => {
    const message = 'This bill is already paid.'
    renderRoutes(routes, `/admin/arrears/2?date=${DAY}`)
    await click(t.record)
    bills = bills.map((b) => ({ ...b, status: 'PAID' }))
    server.use(http.post('*/payments/cash', () => HttpResponse.json({ message }, { status: 409 })))
    await click(t.confirmRecord)
    expect(await screen.findByText(t.nothingToPay)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  it('shows the error of an apartment that does not exist', async () => {
    const message = 'Apartment not found.'
    server.use(http.get('*/arrears/2', () => HttpResponse.json({ message }, { status: 404 })))
    renderRoutes(routes, '/admin/arrears/2')
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByRole('button', { name: t.record })).not.toBeInTheDocument()
  })

  it('is read-only for the president', async () => {
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(president)),
      http.get('*/approvals', () => HttpResponse.json([])),
    )
    const { router } = renderRoutes(routes, `/president/arrears?date=${DAY}`)
    const link = await screen.findByRole('link', { name: t.openFor('1') })
    expect(screen.queryByRole('form', { name: t.pickTitle })).not.toBeInTheDocument()
    await userEvent.click(link)
    expect(await screen.findByRole('group', { name: t.byMonth })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/president/arrears/2')
    expect(screen.queryByText(t.cashTitle)).not.toBeInTheDocument()
    expect(screen.queryByText(t.nothingToPay)).not.toBeInTheDocument()
  })
})
