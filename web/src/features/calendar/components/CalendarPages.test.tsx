// The server has these endpoints, so each test says what they answer.
import { strings, type Deadline, type DeadlineInput } from '@qvorum/shared'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.calendar
const lift: Deadline = {
  id: 7,
  title: 'Lift inspection',
  description: 'Ask for the certificate.',
  dueDate: '2099-03-10',
  type: 'INSPECTION',
  remindDaysBefore: 3,
}

/** What the server has; the handlers change it. */
let deadlines: Deadline[]
/** The periods asked for. */
let asked: string[]
/** The body of the last POST or PUT. */
let sent: unknown

beforeEach(() => {
  deadlines = [lift]
  asked = []
  sent = undefined
  tokenStore.set('jwt-1')
  const save = (id: number) =>
    async ({ request }: { request: Request }) => {
      sent = await request.json()
      const saved = { ...(sent as DeadlineInput), id }
      deadlines = [...deadlines.filter((d) => d.id !== id), saved]
      return HttpResponse.json(saved)
    }
  server.use(
    http.get('*/auth/me', () => HttpResponse.json(administrator)),
    http.get('*/deadlines', ({ request }) => {
      const params = new URL(request.url).searchParams
      const [from, to] = [params.get('from') ?? '', params.get('to') ?? '']
      asked.push(`${from}/${to}`)
      return HttpResponse.json(deadlines.filter((d) => d.dueDate >= from && d.dueDate <= to))
    }),
    http.post('*/deadlines', save(8)),
    http.put('*/deadlines/7', save(7)),
    http.delete('*/deadlines/7', () => {
      deadlines = []
      return new HttpResponse(null, { status: 204 })
    }),
  )
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const setDate = (value: string) => fireEvent.change(screen.getByLabelText(t.dueDate), { target: { value } })
const list = (month: string) => screen.findByRole('list', { name: t.deadlinesOf(month) })

describe('the calendar (UC18)', () => {
  it('shows the deadlines of the month on their days, and moves between months', async () => {
    const { router } = renderRoutes(routes, '/admin/calendar?month=2099-02')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
    await click(t.next)

    expect(within(await list('March 2099')).getByText(/10 March 2099 · Reminder 3 days before/)).toBeInTheDocument()
    const day = within(screen.getByRole('table', { name: 'March 2099' })).getByRole('cell', { name: /^10/ })
    expect(within(day).getByRole('link', { name: lift.title })).toHaveAttribute('href', '/admin/calendar/7/edit')
    expect(asked).toEqual(['2099-02-01/2099-02-28', '2099-03-01/2099-03-31'])
    expect(router.state.location.search).toBe('?month=2099-03')
  })

  it('deletes a deadline after a confirmation', async () => {
    renderRoutes(routes, '/admin/calendar?month=2099-03')
    await click(t.deleteFor(lift.title))
    await userEvent.click(screen.getByRole('button', { name: strings.common.delete }))
    expect(await screen.findByText(t.deleted(lift.title))).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: lift.title })).not.toBeInTheDocument()

    // The message is about the month that was open.
    await click(t.next)
    expect(screen.queryByText(t.deleted(lift.title))).not.toBeInTheDocument()
  })

  it('shows the server’s message when the month cannot be loaded', async () => {
    server.use(http.get('*/deadlines', () => HttpResponse.json({ message: 'Broken.' }, { status: 500 })))
    renderRoutes(routes, '/admin/calendar')
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken.')
    expect(screen.queryByText(t.empty)).not.toBeInTheDocument()
  })
})

describe('the deadline form (UC18)', () => {
  it('adds a deadline and opens its month', async () => {
    const { router } = renderRoutes(routes, '/admin/calendar')
    await userEvent.click(await screen.findByRole('link', { name: t.add }))
    await userEvent.type(await screen.findByLabelText(t.name), 'Insurance')
    setDate('2020-01-01')
    await click(strings.common.save)
    expect(screen.getByText(t.datePast)).toBeInTheDocument()
    expect(screen.getByLabelText(t.dueDate)).toHaveFocus()
    expect(sent).toBeUndefined()

    setDate('2099-04-02')
    await userEvent.selectOptions(screen.getByLabelText(t.type), t.types.CONTRACT)
    await click(strings.common.save)
    expect(await screen.findByText(t.saved('Insurance'))).toBeInTheDocument()
    expect(within(await list('April 2099')).getByRole('heading', { name: 'Insurance' })).toBeInTheDocument()
    expect(sent).toEqual({
      title: 'Insurance',
      description: null,
      dueDate: '2099-04-02',
      type: 'CONTRACT',
      remindDaysBefore: 3,
    })
    // Not again after a refresh.
    expect(router.state.location.state).toBeNull()
  })

  it('edits a past deadline without changing its date', async () => {
    deadlines = [{ ...lift, dueDate: '2020-01-10' }]
    renderRoutes(routes, '/admin/calendar/7/edit')
    const days = await screen.findByLabelText(t.remindDaysBefore)
    expect(screen.getByLabelText(t.description)).toHaveValue(lift.description)
    await userEvent.clear(days)
    await userEvent.type(days, '0')
    await click(strings.common.save)
    expect(within(await list('January 2020')).getByText(new RegExp(t.remindedOnDay))).toBeInTheDocument()
    expect(sent).toMatchObject({ dueDate: '2020-01-10', remindDaysBefore: 0 })
  })

  it('shows the errors of the server, and a deadline that does not exist', async () => {
    const message = 'The date must be in the future.'
    server.use(http.put('*/deadlines/7', () => HttpResponse.json({ message }, { status: 400 })))
    const page = renderRoutes(routes, '/admin/calendar/7/edit')
    await click(strings.common.save)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    page.unmount()

    renderRoutes(routes, '/admin/calendar/999/edit')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
    expect(screen.queryByLabelText(t.name)).not.toBeInTheDocument()
  })
})
