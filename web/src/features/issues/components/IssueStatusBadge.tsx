import { strings, type IssueStatus } from '@qvorum/shared'
import { StatusBadge } from '../../../components/StatusBadge'

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return <StatusBadge status={status} label={strings.issues.statuses[status]} />
}
