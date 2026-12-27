// The server has these endpoints, so each test says what they answer.
import { strings, type User } from '@qvorum/shared'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator, resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.statistics
const PAGE = '/admin/statistics?from=2026-10&to=2026-11'
const president: User = { ...resident, id: 3, roles: ['PRESIDENT'], apartmentId: null }

/** The addresses asked for, in order. */
let asked: string[]

beforeEach(() => {
  asked = []
  tokenStore.set('jwt-1')
  const answer = (body: object[]) =>
    ({ request }: { request: Request }) => {
      const { pathname, search } = new URL(request.url)
      asked.push(pathname.split('/').at(-1) + search)
      return HttpResponse.json(body)
    }
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get(
      '*/statistics/consumption',
      answer([
        { month: '2026-10', value: 30, unit: 'm³' },
        { month: '2026-11', value: 10.5, unit: 'm³' },
      ]),
    ),
    http.get(
      '*/statistics/expenses',
      answer([
        { category: 'Cleaning', amount: 25000, percent: 25 },
        { category: 'Cold water', amount: 75000, percent: 75 },
      ]),
    ),
    http.get(
      '*/statistics/collections',
      answer([
        { month: '2026-10', collected: 60000, outstanding: 20000 },
        { month: '2026-11', collected: 0, outstanding: 0 },
      ]),
    ),
  )
})

const chart = (title: string) => screen.findByRole('group', { name: t.chartHint(title) })
const waterTitle = t.consumption('Cold water')

describe('statistics (UC20)', () => {
  it('shows the three statistics of the period', async () => {
    renderRoutes(routes, PAGE)
    await chart(waterTitle)
    expect(asked).toEqual([
      'consumption?from=2026-10&to=2026-11&meterType=COLD_WATER',
      'expenses?from=2026-10&to=2026-11',
      'collections?from=2026-10&to=2026-11',
    ])
    expect(screen.getByText(t.consumptionTotal('40.5 m³', '20.3 m³'))).toBeInTheDocument()
    expect(screen.getByText(/RON\s600\.00 collected of RON\s800\.00 billed \(75%\)/)).toBeInTheDocument()
    const expenses = within(screen.getByRole('list', { name: t.expenses })).getAllByRole('listitem')
    expect(expenses[0]).toHaveTextContent(/Cold water.*RON\s750\.00 · 75%/) // the largest first
  })

  it('reads the months with the arrow keys, and has the same numbers in a table', async () => {
    renderRoutes(routes, PAGE)
    const plot = await chart(t.collections)
    plot.focus()
    await userEvent.keyboard('{ArrowRight}')
    const tooltip = within(plot).getByRole('status')
    expect(tooltip).toHaveTextContent(/October 2026RON\s600\.00 CollectedRON\s200\.00 Outstanding/)
    await userEvent.keyboard('{ArrowRight}{ArrowRight}')
    expect(tooltip).toHaveTextContent('November 2026')
    await userEvent.keyboard('{Escape}')
    expect(tooltip).toBeEmptyDOMElement()

    await userEvent.click(screen.getAllByText(t.showTable)[1])
    const table = within(screen.getByRole('group', { name: t.collections }))
    expect(table.getByRole('row', { name: /October 2026 RON\s600\.00 RON\s200\.00/ })).toBeInTheDocument()
  })

  it('loads another meter type and keeps the filters in the address', async () => {
    const { router } = renderRoutes(routes, PAGE)
    await chart(waterTitle)
    await userEvent.selectOptions(screen.getByLabelText(t.meterType), 'GAS')
    await chart(t.consumption('Gas'))
    expect(asked).toContain('consumption?from=2026-10&to=2026-11&meterType=GAS')
    expect(router.state.location.search).toBe('?from=2026-10&to=2026-11&meter=GAS')
  })

  it('does not ask the server when the period is reversed', async () => {
    renderRoutes(routes, '/admin/statistics?from=2026-11&to=2026-10')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.periodInvalid)
    expect(screen.getByLabelText(t.from)).toBeInvalid()
    expect(asked).toEqual([])
    await userEvent.selectOptions(screen.getByLabelText(t.to), '2026-11')
    await chart(waterTitle)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says when there is no data, and shows a server error', async () => {
    server.use(
      http.get('*/statistics/consumption', () => HttpResponse.json([{ month: '2026-10', value: 0, unit: 'm³' }])),
      http.get('*/statistics/expenses', () => HttpResponse.json([])),
      http.get('*/statistics/collections', () =>
        HttpResponse.json([{ month: '2026-10', collected: 0, outstanding: 0 }]),
      ),
    )
    const page = renderRoutes(routes, PAGE)
    await waitFor(() => expect(screen.getAllByText(t.noData)).toHaveLength(3))
    page.unmount()

    server.use(http.get('*/statistics/expenses', () => HttpResponse.json({ message: 'Broken.' }, { status: 500 })))
    renderRoutes(routes, PAGE)
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken.')
  })

  it('is also for the president', async () => {
    server.use(
      http.get('*/auth/me', () => HttpResponse.json(president)),
      http.get('*/approvals', () => HttpResponse.json([])),
    )
    renderRoutes(routes, '/president')
    await userEvent.click(await screen.findByRole('link', { name: strings.presidentNav.statistics }))
    expect(await chart(waterTitle)).toBeInTheDocument()
  })
})
