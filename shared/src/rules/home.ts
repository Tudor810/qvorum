// The home page: what still needs the resident's attention, picked from the data of the other pages.
import type { Announcement, BillItem, IssueReport, IsoDate, Meter, Vote } from '../types'

/** The due date itself is still on time. */
export function isOverdue(bill: BillItem, today: IsoDate): boolean {
  return bill.status === 'UNPAID' && bill.dueDate < today
}

/** Meters without a reading for the month ("YYYY-MM"). */
export function metersToRead(meters: Meter[], month: string): Meter[] {
  return meters.filter((m) => m.lastReading?.month !== month)
}

/** Open votes the apartment has not voted in, the first to end first. */
export function votesToCast(openVotes: Vote[]): Vote[] {
  return openVotes.filter((v) => v.myOptionId === null).sort((a, b) => a.deadline.localeCompare(b.deadline))
}

export function unreadAnnouncements(announcements: Announcement[]): Announcement[] {
  return announcements.filter((a) => !a.read)
}

export function unresolvedIssues(issues: IssueReport[]): IssueReport[] {
  return issues.filter((i) => i.status !== 'RESOLVED')
}
