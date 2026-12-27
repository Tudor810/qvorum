// UC22 – Approve expenses above the threshold and vote results (docs/api-contract.md).
import type { ApprovalRequest, ApprovalStatus, DecisionInput, Id } from '../types'
import type { ApiClient } from './client'

/** Newest first. The administrator may read them too. */
export function getApprovals(api: ApiClient, status: ApprovalStatus = 'PENDING') {
  return api.get<ApprovalRequest[]>(`/approvals?status=${status}`)
}

/** The administrator is notified, and for a vote the residents too. 409 "This request is already decided." */
export function decideApproval(api: ApiClient, id: Id, input: DecisionInput) {
  return api.put<ApprovalRequest>(`/approvals/${id}`, input)
}
