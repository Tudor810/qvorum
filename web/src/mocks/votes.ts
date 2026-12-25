// Mocks for UC9 – Take part in votes (only for the tests: the server has them).
// The building has 24 apartments. Votes 6 and 5 are open, the user's apartment already voted in 4 (still
// open), 3 waits for the president, 2 was approved and 1 rejected (turnout too low).
// To try the error paths:
//   - voting in 6 ("Bicycle parking") gives 409 "The vote is closed.", as if the administrator closed it
//     while the page was open; from then on it is closed;
//   - /votes/999 is not found.
import type { User, Vote, VoteResults, VoteStatus } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb } from './utils'

const ELIGIBLE = 24
const CLOSES_WHILE_VOTING = 6

interface SeedVote {
  id: number
  title: string
  description: string
  /** Option text and its ballots from the other apartments. */
  options: [text: string, ballots: number][]
  /** A date, or for the open votes the number of days from now, so they never expire. */
  deadline: string | number
  validationThreshold: number
  status: VoteStatus
  /** Index of the option the user's apartment chose in the seed. */
  myOption?: number
}

const VOTES: SeedVote[] = [
  {
    id: 6,
    title: 'Bicycle parking in the courtyard',
    description: 'Should we install a covered bicycle rack next to the main entrance?',
    options: [['Yes', 5], ['No', 4]],
    deadline: 3,
    validationThreshold: 50,
    status: 'ACTIVE',
  },
  {
    id: 5,
    title: 'Repainting the staircase',
    description:
      'The walls of the staircase were last painted in 2014. We received three offers; the work takes about two ' +
      'weeks and is paid from the repair fund.\n\nWhich option do you prefer?',
    options: [['Repaint in spring 2027', 7], ['Repaint in autumn 2027', 3], ['Do not repaint', 2]],
    deadline: 10,
    validationThreshold: 60,
    status: 'ACTIVE',
  },
  {
    id: 4,
    title: 'Video surveillance at the entrance',
    description: 'One camera at the main entrance, with recordings kept for 20 days.',
    options: [['For', 9], ['Against', 3]],
    deadline: 6,
    validationThreshold: 50,
    status: 'ACTIVE',
    myOption: 0,
  },
  {
    id: 3,
    title: 'New cleaning company',
    description: 'Replace the current cleaning company starting with February 2027.',
    options: [['For', 12], ['Against', 5]],
    deadline: '2026-12-15T18:00:00Z',
    validationThreshold: 50,
    status: 'CLOSED',
    myOption: 1,
  },
  {
    id: 2,
    title: 'Replacing the intercom',
    description: 'Replace the old intercom with a system that uses access tags.',
    options: [['For', 18], ['Against', 2]],
    deadline: '2026-11-10T18:00:00Z',
    validationThreshold: 50,
    status: 'APPROVED',
    myOption: 0,
  },
  {
    id: 1,
    title: 'Renting out the ground floor storage room',
    description: 'Rent the unused storage room to a local shop.',
    options: [['For', 4], ['Against', 3]],
    deadline: '2026-10-01T17:00:00Z',
    validationThreshold: 50,
    status: 'REJECTED',
  },
]

const optionId = (voteId: number, index: number) => voteId * 10 + index + 1

function myOptionId(user: User, vote: SeedVote): number | null {
  if (user.apartmentId === null) return null
  const cast = mockDb.ballots.get(user.apartmentId)?.get(vote.id)
  return cast ?? (vote.myOption === undefined ? null : optionId(vote.id, vote.myOption))
}

const statusOf = (vote: SeedVote): VoteStatus => (mockDb.closedVotes.has(vote.id) ? 'CLOSED' : vote.status)

function toVote(user: User, vote: SeedVote): Vote {
  return {
    id: vote.id,
    title: vote.title,
    description: vote.description,
    options: vote.options.map(([text], i) => ({ id: optionId(vote.id, i), text })),
    deadline:
      typeof vote.deadline === 'number'
        ? new Date(Date.now() + vote.deadline * 24 * 60 * 60 * 1000).toISOString()
        : vote.deadline,
    validationThreshold: vote.validationThreshold,
    status: statusOf(vote),
    myOptionId: myOptionId(user, vote),
  }
}

const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10)

function resultsOf(user: User, vote: SeedVote): VoteResults {
  const mine = myOptionId(user, vote)
  const counts = vote.options.map(([, others], i) => others + (optionId(vote.id, i) === mine ? 1 : 0))
  const ballots = counts.reduce((sum, n) => sum + n, 0)
  const turnout = percent(ballots, ELIGIBLE)
  return {
    voteId: vote.id,
    eligible: ELIGIBLE,
    ballots,
    turnout,
    thresholdMet: turnout >= vote.validationThreshold,
    options: vote.options.map(([text], i) => ({
      id: optionId(vote.id, i),
      text,
      ballots: counts[i],
      percent: percent(counts[i], ballots),
    })),
    status: statusOf(vote),
  }
}

export const voteHandlers = [
  http.get(apiUrl('/votes'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const status = new URL(request.url).searchParams.get('status')
    return HttpResponse.json(VOTES.map((v) => toVote(user, v)).filter((v) => !status || v.status === status))
  }),

  http.get(apiUrl('/votes/:id/results'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    const vote = VOTES.find((v) => v.id === Number(params.id))
    return vote ? HttpResponse.json(resultsOf(user, vote)) : apiError(404, 'Vote not found.')
  }),

  http.post(apiUrl('/votes/:id/ballots'), async ({ request, params }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user
    if (!user.roles.includes('RESIDENT') || user.apartmentId === null) {
      return apiError(403, 'Only residents with an apartment can vote.')
    }
    const vote = VOTES.find((v) => v.id === Number(params.id))
    if (!vote) return apiError(404, 'Vote not found.')
    if (vote.id === CLOSES_WHILE_VOTING) mockDb.closedVotes.add(vote.id)
    if (statusOf(vote) !== 'ACTIVE') return apiError(409, 'The vote is closed.')
    if (myOptionId(user, vote) !== null) return apiError(409, 'Your apartment has already voted.')

    const body = (await request.json()) as { optionId: number }
    if (!vote.options.some((_, i) => optionId(vote.id, i) === body.optionId)) {
      return apiError(400, 'This option does not exist.')
    }
    const ballots = mockDb.ballots.get(user.apartmentId) ?? new Map<number, number>()
    mockDb.ballots.set(user.apartmentId, ballots.set(vote.id, body.optionId))
    return HttpResponse.json(toVote(user, vote), { status: 201 })
  }),
]
