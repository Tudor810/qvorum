import { strings, type AnnouncementType } from '@qvorum/shared'
import { StatusBadge } from '../../../components/StatusBadge'

export function AnnouncementTypeBadge({ type }: { type: AnnouncementType }) {
  return <StatusBadge status={type} label={strings.noticeBoard.typeBadge[type]} />
}
