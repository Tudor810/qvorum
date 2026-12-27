// The list and the results come from the UC9 mock (src/mocks/votes.ts). The server has the other endpoints,
// so each test says what they answer.
import { strings, type Vote } from '@qvorum/shared'
import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { administrator } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.voteManagement
const v = strings.votes
const stairs: Vote = {
  id: 5, // "Repainting the staircase" in the mock
  title: 'Repainting the staircase',
  description: 'Which option do you prefer?',
  options: [
    { id: 51, text: 'Repaint in spring 2027' },
    { id: 52, text: 'Do not repaint' },
  ],
  deadline: '2027-01-20T16:00:00Z',
  validationThreshold: 60,
  status: 'ACTIVE',
  myOptionId: null,
}

beforeEach(() => {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(administrator)))
})

const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const type = (label: string, text: string) => userEvent.type(screen.getByLabelText(label), text)

describe('the votes table (UC15)', () => {
  it('shows each vote with its status', async () => {
    renderRoutes(routes, '/admin/votes')
    const row = (await screen.findByRole('rowheader', { name: 'New cleaning company' })).closest('tr') as HTMLElement
    expect(within(row).getByText(v.statuses.CLOSED)).toBeInTheDocument()
  })
})

describe('a new vote (UC15)', () => {
  it('checks the form, then opens the vote and shows it', async () => {
    let sent: unknown
    server.use(
      http.post('*/votes', async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json(stairs, { status: 201 })
      }),
    )
    renderRoutes(routes, '/admin/votes/new')
    await click(t.create)
    expect(screen.getAllByText(t.optionRequired)).toHaveLength(2)
    expect(screen.getByLabelText(t.name)).toHaveFocus()

    await type(t.name, 'Roof')
    await type(t.description, 'Repair it?')
    await type(t.option(1), 'Yes')
    await type(t.option(2), 'No')
    // With 2 options none can be removed; a third one can.
    expect(screen.queryByRole('button', { name: t.removeOption(1) })).not.toBeInTheDocument()
    await click(t.addOption)
    await type(t.option(3), 'Later')
    await click(t.removeOption(2))
    fireEvent.change(screen.getByLabelText(t.deadline), { target: { value: '2099-01-20T18:00' } })
    await click(t.create)

    expect(await screen.findByText(t.created)).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: stairs.title })).toBeInTheDocument()
    expect(sent).toEqual({
      title: 'Roof',
      description: 'Repair it?',
      options: ['Yes', 'Later'],
      deadline: new Date(2099, 0, 20, 18).toISOString(),
      validationThreshold: 50,
    })
  })

  it('shows the server’s message (400)', async () => {
    const message = 'The deadline must be in the future.'
    server.use(http.post('*/votes', () => HttpResponse.json({ message }, { status: 400 })))
    renderRoutes(routes, '/admin/votes/new')
    await screen.findByLabelText(t.name)
    await type(t.name, 'Roof')
    await type(t.description, 'Repair it?')
    await type(t.option(1), 'Yes')
    await type(t.option(2), 'No')
    fireEvent.change(screen.getByLabelText(t.deadline), { target: { value: '2099-01-20T18:00' } })
    await click(t.create)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})

describe('one vote (UC15)', () => {
  it('shows the results, warns about closing early, then closes it', async () => {
    server.use(http.post('*/votes/5/close', () => HttpResponse.json({ ...stairs, status: 'CLOSED' })))
    renderRoutes(routes, '/admin/votes/5')
    expect(await screen.findByText(v.turnout(12, 24, '50%'))).toBeInTheDocument()
    expect(screen.getByText(v.thresholdNotMetYet('60%'))).toBeInTheDocument()

    await click(t.close)
    expect(screen.getByRole('group', { name: /^Residents can still vote until/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: strings.common.cancel })).toHaveFocus()
    await click(t.close)

    expect(await screen.findByText(t.closed)).toBeInTheDocument()
    expect(screen.getByText(v.statuses.CLOSED)).toBeInTheDocument()
    expect(await screen.findByText(v.thresholdNotMet('60%'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.close })).not.toBeInTheDocument()
  })

  it('lets a vote past its deadline be closed, without the early warning', async () => {
    server.use(http.get('*/votes', () => HttpResponse.json([{ ...stairs, deadline: '2026-01-01T10:00:00Z' }])))
    renderRoutes(routes, '/admin/votes/5')
    expect(await screen.findByText(v.ended)).toBeInTheDocument()
    await click(t.close)
    expect(screen.getByRole('group', { name: t.confirmClose })).toBeInTheDocument()
  })

  it('says so and shows the current state when it was already closed (409)', async () => {
    const message = 'The vote is already closed.'
    renderRoutes(routes, '/admin/votes/5')
    await click(t.close)
    server.use(
      http.post('*/votes/5/close', () => HttpResponse.json({ message }, { status: 409 })),
      http.get('*/votes', () => HttpResponse.json([{ ...stairs, status: 'APPROVED' }])),
    )
    await click(t.close)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(await screen.findByText(v.statuses.APPROVED)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.close })).not.toBeInTheDocument()
  })

  it('cannot close a finished vote, and says when a vote does not exist', async () => {
    const { unmount } = renderRoutes(routes, '/admin/votes/2')
    expect(await screen.findByText(v.statuses.APPROVED)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t.close })).not.toBeInTheDocument()
    unmount()
    renderRoutes(routes, '/admin/votes/999')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })
})
