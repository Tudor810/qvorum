// UC9 – Take part in votes (docs/api-contract.md).
import type { Id, Vote, VoteResults, VoteStatus } from '../types'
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
