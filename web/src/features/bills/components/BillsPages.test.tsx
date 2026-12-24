// The four pages of UC7, against the app's own mock handlers (src/mocks/bills.ts); only GET /auth/me is faked.
import { strings, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'
import { saveCsv } from '../utils/saveFile'

vi.mock('../utils/saveFile', () => ({ saveCsv: vi.fn() }))

const t = strings.bills
const p = strings.payments

function logInAs(user: User) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
}

beforeEach(() => logInAs(resident))
afterEach(() => {
  vi.mocked(saveCsv).mockClear()
  vi.restoreAllMocks()
})

describe('BillsPage', () => {
  it('lists the bills, newest first, and opens one', async () => {
    renderRoutes(routes, '/bills')
    const items = within(await screen.findByRole('list', { name: t.list })).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    expect(items[0]).toHaveTextContent('November 2026')
    expect(items[0]).toHaveTextContent('975.17')
    expect(items[0]).toHaveTextContent(t.statuses.UNPAID)
    expect(items[3]).toHaveTextContent(t.statuses.PAID)
    // Only the newest unpaid bill can be paid: it includes the older ones.
    expect(within(items[0]).getByRole('link', { name: strings.pay.payFor('November 2026') })).toBeInTheDocument()
    expect(within(items[1]).getByText(strings.pay.includedIn('November 2026'))).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /^Pay the bill/ })).toHaveLength(1)

    await userEvent.click(screen.getByRole('link', { name: t.viewFor('November 2026') }))
    expect(await screen.findByRole('heading', { name: t.billFor('November 2026') })).toBeInTheDocument()
  })

  it('says when no bill was published yet', async () => {
    server.use(http.get('*/apartments/2/bills', () => HttpResponse.json([])))
    renderRoutes(routes, '/bills')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
  })

  it('shows the server error', async () => {
    server.use(http.get('*/apartments/2/bills', () => HttpResponse.json({ message: 'No access.' }, { status: 403 })))
    renderRoutes(routes, '/bills')
    expect(await screen.findByRole('alert')).toHaveTextContent('No access.')
  })

  it('explains that an account without an apartment has no bills', async () => {
    logInAs({ ...resident, apartmentId: null })
    renderRoutes(routes, '/bills')
    expect(await screen.findByText(t.noApartment)).toBeInTheDocument()
  })
})

describe('BillPage', () => {
  it('shows the expenses, the unpaid months, the penalties and the total', async () => {
    renderRoutes(routes, '/bills/2026-11')
    const table = await screen.findByRole('table')
    expect(within(table).getByRole('row', { name: /Cold water/ })).toHaveTextContent(t.splitMethods.CONSUMPTION)
    expect(within(table).getByRole('row', { name: new RegExp(t.penalties) })).toHaveTextContent('10.12')
    expect(within(table).getByRole('row', { name: new RegExp(t.arrears) })).toHaveTextContent('641.08')
    expect(within(table).getByRole('row', { name: new RegExp(`^${t.total}`) })).toHaveTextContent('975.17')
    expect(await screen.findByRole('link', { name: strings.pay.payFor('November 2026') })).toHaveAttribute(
      'href',
      '/bills/2026-11/pay',
    )
  })

  it('hides empty extras and the Pay button on a paid bill', async () => {
    renderRoutes(routes, '/bills/2026-08')
    const table = await screen.findByRole('table')
    expect(within(table).queryByText(t.arrears)).not.toBeInTheDocument()
    expect(within(table).queryByText(t.penalties)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Pay the bill/ })).not.toBeInTheDocument()
  })

  it('says that the month is not published yet (404)', async () => {
    renderRoutes(routes, '/bills/2027-01')
    expect(await screen.findByRole('alert')).toHaveTextContent('The bill is not published yet.')
  })
})

describe('PaymentsPage', () => {
  it('lists the payments; only successful ones have a receipt', async () => {
    renderRoutes(routes, '/bills/payments')
    const rows = within(await screen.findByRole('table', { name: p.title })).getAllByRole('row')
    expect(rows).toHaveLength(3) // header + 2 payments
    expect(rows[1]).toHaveTextContent(p.methods.CASH)
    expect(rows[1]).toHaveTextContent('18 September 2026')
    expect(within(rows[1]).getByRole('link')).toHaveAttribute('href', '/bills/payments/202')
    expect(rows[2]).toHaveTextContent(p.statuses.FAILED)
    expect(within(rows[2]).queryByRole('link')).not.toBeInTheDocument()
  })

  it('downloads the history as CSV', async () => {
    renderRoutes(routes, '/bills/payments')
    await userEvent.click(await screen.findByRole('button', { name: p.exportCsv }))
    await waitFor(() => expect(saveCsv).toHaveBeenCalledOnce())
    const [text, fileName] = vi.mocked(saveCsv).mock.calls[0]
    expect(fileName).toBe(p.exportFile)
    expect(text.split('\r\n')[1]).toBe('2026-08,307.70,CASH,SUCCEEDED,QV-202,2026-09-18T10:15:00Z')
  })

  it('shows an error when the export fails, and keeps the list', async () => {
    server.use(
      http.get('*/apartments/2/payments/export', () => HttpResponse.json({ message: 'Export failed.' }, { status: 500 })),
    )
    renderRoutes(routes, '/bills/payments')
    await userEvent.click(await screen.findByRole('button', { name: p.exportCsv }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Export failed.')
    expect(screen.getByRole('table', { name: p.title })).toBeInTheDocument()
    expect(saveCsv).not.toHaveBeenCalled()
  })
})

describe('ReceiptPage', () => {
  it('shows the receipt and prints it', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    renderRoutes(routes, '/bills/payments/202')
    const table = await screen.findByRole('table', { name: p.receipt })
    expect(screen.getByRole('heading', { name: p.receiptTitle('QV-202') })).toBeInTheDocument()
    expect(table).toHaveTextContent('Ana Popescu')
    expect(table).toHaveTextContent('307.70')
    await userEvent.click(screen.getByRole('button', { name: p.print }))
    expect(print).toHaveBeenCalledOnce()
  })

  it.each(['201', '999', 'abc'])('shows the error when payment %s has no receipt (404)', async (id) => {
    renderRoutes(routes, `/bills/payments/${id}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Receipt not found.')
  })
})
