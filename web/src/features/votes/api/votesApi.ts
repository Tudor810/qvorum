// Model: binds the shared vote endpoints to this app's API client.
import { castBallot, getVoteResults, getVotes, type Id } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function votesRequest() {
  return getVotes(api)
}

export function castBallotRequest(voteId: Id, optionId: Id) {
  return castBallot(api, voteId, optionId)
}

export function voteResultsRequest(voteId: Id) {
  return getVoteResults(api, voteId)
}
