// The server has these endpoints, so each test says what they answer.
import { strings } from '@qvorum/shared'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'
import { saveCsv } from '../../bills/utils/saveFile'

vi.mock('../../bills/utils/saveFile', () => ({ saveCsv: vi.fn() }))

const t = strings.exports
const HEADER = 'Apartment;Total (RON)\r\n'
const FILE = `${HEADER}1;210,00\r\n`

/** The addresses asked for, with the association. */
let asked: string[]
/** Answers every export with this text. */
function answer(csv: string) {
  server.use(
    http.get('*/exports/:list', ({ request }) => {
      const { pathname, search } = new URL(request.url)
      asked.push(`${pathname.split('/').at(-1)}${search} #${request.headers.get('X-Association-Id')}`)
      return new HttpResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8' } })
    }),
  )
}

beforeEach(() => {
  asked = []
  vi.mocked(saveCsv).mockClear()
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(administrator)))
  answer(FILE)
})

const open = async (list: string) => {
  renderRoutes(routes, '/admin/exports')
  await userEvent.selectOptions(await screen.findByLabelText(t.list), list)
}
const setDay = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const download = () => userEvent.click(screen.getByRole('button', { name: t.download }))

describe('export lists (UC21)', () => {
  it('downloads the bill of the chosen month', async () => {
    await open(t.lists.bill)
    const month = screen.getByLabelText<HTMLSelectElement>(t.month)
    await userEvent.selectOptions(month, month.options[2])
    await download()
    const file = `qvorum-bill-${month.value}.csv`
    expect(await screen.findByText(t.downloaded(file))).toBeInTheDocument()
    expect(asked).toEqual([`bill?month=${month.value} #1`])
    expect(saveCsv).toHaveBeenCalledExactlyOnceWith(FILE, file)
  })

  it('downloads the payments of a period, once it is right', async () => {
    await open(t.lists.payments)
    setDay(t.from, '2026-11-30')
    setDay(t.to, '2026-11-01')
    await download()
    expect(screen.getByText(t.periodInvalid)).toBeInTheDocument()
    expect(screen.getByLabelText(t.to)).toHaveFocus()
    expect(asked).toEqual([])

    setDay(t.from, '2026-10-01')
    await download()
    expect(await screen.findByText(t.downloaded('qvorum-payments-2026-10-01-2026-11-01.csv'))).toBeInTheDocument()
    expect(asked).toEqual(['payments?from=2026-10-01&to=2026-11-01 #1'])
  })

  it('says when there is no data, and saves no file', async () => {
    answer(HEADER)
    await open(t.lists.arrears)
    setDay(t.date, '2026-01-01')
    await download()
    expect(await screen.findByText(t.noData)).toBeInTheDocument()
    expect(asked).toEqual(['arrears?date=2026-01-01 #1'])
    expect(saveCsv).not.toHaveBeenCalled()

    // The message is about the old date.
    setDay(t.date, '2026-12-01')
    expect(screen.queryByText(t.noData)).not.toBeInTheDocument()
  })

  it('shows the server’s message when the month has no bill', async () => {
    const message = 'There is no bill for this month.'
    server.use(http.get('*/exports/bill', () => HttpResponse.json({ message }, { status: 404 })))
    await open(t.lists.bill)
    await download()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(saveCsv).not.toHaveBeenCalled()
  })
})
