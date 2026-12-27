import { strings } from '@qvorum/shared'
import type { Approval } from '../api/approvalsApi'

/** What the request is about: "Lift SRL, F-12", or the title of the vote. */
export function nameOf(approval: Approval): string {
  if (approval.type === 'EXPENSE') return strings.billing.invoiceName(approval.invoice.supplier, approval.invoice.number)
  return approval.vote?.title ?? strings.approvals.unknownVote
}

/** Newest decision first. */
export function byDecision(a: Approval, b: Approval): number {
  return (b.decidedAt ?? '').localeCompare(a.decidedAt ?? '')
}
