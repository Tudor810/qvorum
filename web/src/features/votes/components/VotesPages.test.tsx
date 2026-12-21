// The two pages of UC9, against the app's own mock handlers (src/mocks/votes.ts); only GET /auth/me is faked.
import { strings, type User, type Vote } from '@qvorum/shared'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw/http'
import { beforeEach, describe, expect, it } from 'vitest'
import { routes } from '../../../app/routes'
import { tokenStore } from '../../../lib/api'
import { resident } from '../../../test/fixtures'
import { renderRoutes } from '../../../test/render'
import { server } from '../../../test/server'

const t = strings.votes

function logInAs(user: User) {
  tokenStore.set('jwt-1')
  server.use(http.get('*/auth/me', () => HttpResponse.json(user)))
}

beforeEach(() => logInAs(resident))

const submit = async () => userEvent.click(await screen.findByRole('button', { name: t.submit }))
const results = async () => within(await screen.findByRole('list', { name: t.results })).getAllByRole('listitem')

describe('VotesPage', () => {
  it('lists the open votes first, then the finished ones', async () => {
    renderRoutes(routes, '/votes')
    const open = within(await screen.findByRole('list', { name: t.open })).getAllByRole('listitem')
    expect(open).toHaveLength(3)
    expect(open[1]).toHaveTextContent(t.notVoted)
    expect(open[2]).toHaveTextContent(t.voted)

    const finished = within(screen.getByRole('list', { name: t.finished })).getAllByRole('listitem')
    expect(finished[0]).toHaveTextContent(t.statuses.CLOSED)
    expect(finished[1]).toHaveTextContent(t.statuses.APPROVED)
    expect(finished[2]).toHaveTextContent(t.statuses.REJECTED)
  })

  it('says when there are no votes, and shows a server error', async () => {
    server.use(http.get('*/votes', () => HttpResponse.json([])))
    const empty = renderRoutes(routes, '/votes')
    expect(await screen.findByText(t.empty)).toBeInTheDocument()
    empty.unmount()

    server.use(http.get('*/votes', () => HttpResponse.json({ message: 'No access.' }, { status: 403 })))
    renderRoutes(routes, '/votes')
    expect(await screen.findByRole('alert')).toHaveTextContent('No access.')
  })
})

describe('VotePage', () => {
  it('sends the vote, then shows it with the results so far', async () => {
    renderRoutes(routes, '/votes/5')
    await userEvent.click(await screen.findByRole('radio', { name: 'Repaint in spring 2027' }))
    expect(screen.queryByRole('heading', { name: t.resultsSoFar })).not.toBeInTheDocument()
    await submit()

    expect(await screen.findByText(t.saved)).toBeInTheDocument()
    expect(screen.getByText(t.myVote, { exact: false })).toHaveTextContent('Repaint in spring 2027')
    expect(screen.queryByRole('button', { name: t.submit })).not.toBeInTheDocument()
    expect((await results())[0]).toHaveTextContent('8 votes · 61.5%')
    expect(screen.getByText(t.turnout(13, 24, '54.2%'))).toBeInTheDocument()
    expect(screen.getByText(t.thresholdNotMetYet('60%'))).toBeInTheDocument()
  })

  it('needs an option before sending', async () => {
    renderRoutes(routes, '/votes/5')
    await submit()
    expect(screen.getByRole('alert')).toHaveTextContent(t.optionRequired)
  })

  it('shows the closed vote and its results when it was closed meanwhile (409)', async () => {
    renderRoutes(routes, '/votes/6')
    await userEvent.click(await screen.findByRole('radio', { name: 'Yes' }))
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('The vote is closed.')
    expect(await results()).toHaveLength(2)
    expect(screen.getByText(t.didNotVote)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('shows the own vote and the results when the apartment already voted', async () => {
    renderRoutes(routes, '/votes/4')
    expect(await screen.findByText(t.myVote, { exact: false })).toHaveTextContent('For')
    expect(await results()).toHaveLength(2)
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('does not accept votes after the deadline, even if the vote was not closed yet', async () => {
    const expired: Vote = {
      id: 5,
      title: 'Expired',
      description: '',
      options: [{ id: 51, text: 'Yes' }],
      deadline: '2026-01-01T10:00:00Z',
      validationThreshold: 50,
      status: 'ACTIVE',
      myOptionId: null,
    }
    server.use(http.get('*/votes', () => HttpResponse.json([expired])))
    renderRoutes(routes, '/votes/5')
    expect(await screen.findByText(t.ended)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: t.results })).toBeInTheDocument()
  })

  it('does not let an account without an apartment vote', async () => {
    logInAs({ ...resident, apartmentId: null })
    renderRoutes(routes, '/votes/5')
    expect(await screen.findByText(t.residentsOnly)).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it.each(['999', 'abc'])('says that vote %s does not exist', async (id) => {
    renderRoutes(routes, `/votes/${id}`)
    expect(await screen.findByRole('alert')).toHaveTextContent(t.notFound)
  })
})
