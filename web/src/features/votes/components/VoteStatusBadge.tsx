import { strings, type Vote } from '@qvorum/shared'
import { StatusBadge } from '../../../components/StatusBadge'

/** An ACTIVE vote past its deadline shows "Ended": the administrator has not closed it yet. */
export function VoteStatusBadge({ vote, open }: { vote: Vote; open: boolean }) {
  if (vote.status === 'ACTIVE' && !open) return <StatusBadge status="CLOSED" label={strings.votes.ended} />
  return <StatusBadge status={vote.status} label={strings.votes.statuses[vote.status]} />
}
