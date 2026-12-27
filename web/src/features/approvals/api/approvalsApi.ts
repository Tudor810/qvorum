// Model: binds the shared approval endpoints to this app's API client.
import {
  decideApproval,
  getApprovals,
  getVotes,
  type ApprovalRequest,
  type ApprovalStatus,
  type DecisionInput,
  type Id,
  type Vote,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

/** A request, with the vote it is about: the server sends only the results of the vote, not its title. */
export type Approval = ApprovalRequest & { vote: Vote | null }

export async function approvalsRequest(...statuses: ApprovalStatus[]): Promise<Approval[]> {
  const requests = (await Promise.all(statuses.map((status) => getApprovals(api, status)))).flat()
  const votes = requests.some((r) => r.type === 'VOTE_RESULT') ? await getVotes(api) : []
  return requests.map((r) => ({ ...r, vote: votes.find((v) => v.id === r.voteResults?.voteId) ?? null }))
}

export function decideRequest(id: Id, input: DecisionInput) {
  return decideApproval(api, id, input)
}
