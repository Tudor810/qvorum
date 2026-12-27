import { strings } from '@qvorum/shared'
import { useApprovals } from '../hooks/useApprovals'

/** The number of requests waiting, next to the menu entry; nothing when there are none. */
export function PendingBadge() {
  const { pending } = useApprovals()
  if (pending.length === 0) return null
  return (
    <span className="badge badge-danger" aria-label={strings.approvals.pendingCount(pending.length)}>
      {pending.length}
    </span>
  )
}
