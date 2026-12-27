// UC9 – when a vote accepts ballots.
import type { Vote } from '../types'

/** Open for ballots: the administrator has not closed it and the deadline has not passed (now: ms). */
export function isVoteOpen(vote: Vote, now: number): boolean {
  return vote.status === 'ACTIVE' && new Date(vote.deadline).getTime() > now
}
