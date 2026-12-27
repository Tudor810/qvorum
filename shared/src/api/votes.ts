// UC9 – Take part in votes; UC15 – Create votes and view results (docs/api-contract.md).
import type { Id, Vote, VoteInput, VoteResults, VoteStatus } from '../types'
import type { ApiClient } from './client'

/** The association's votes, newest first. */
export function getVotes(api: ApiClient, status?: VoteStatus) {
  return api.get<Vote[]>(status ? `/votes?status=${status}` : '/votes')
}

/** One ballot per apartment. 409 "Your apartment has already voted." / "The vote is closed." · 400 unknown option. */
export function castBallot(api: ApiClient, voteId: Id, optionId: Id) {
  return api.post<Vote>(`/votes/${voteId}/ballots`, { optionId })
}

/** The results so far, or the final ones. 404 not found. */
export function getVoteResults(api: ApiClient, voteId: Id) {
  return api.get<VoteResults>(`/votes/${voteId}/results`)
}

/** UC15, administrator: opens a vote and notifies every resident. */
export function createVote(api: ApiClient, input: VoteInput) {
  return api.post<Vote>('/votes', input)
}

/** Ends the voting and sends the result to the president (UC22). 409 "The vote is already closed." */
export function closeVote(api: ApiClient, voteId: Id) {
  return api.post<Vote>(`/votes/${voteId}/close`)
}
