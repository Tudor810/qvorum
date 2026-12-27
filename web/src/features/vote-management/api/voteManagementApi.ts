// Model: binds the shared vote endpoints to this app's API client. The results come from the votes feature (UC9).
import { closeVote, createVote, getVotes, type Id, type VoteInput } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function votesRequest() {
  return getVotes(api)
}

export function createVoteRequest(input: VoteInput) {
  return createVote(api, input)
}

export function closeVoteRequest(id: Id) {
  return closeVote(api, id)
}
