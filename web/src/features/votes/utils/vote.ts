import type { Vote } from '@qvorum/shared'

/** Open for ballots: the administrator has not closed it and the deadline has not passed (now: ms). */
export function isOpen(vote: Vote, now: number): boolean {
  return vote.status === 'ACTIVE' && new Date(vote.deadline).getTime() > now
}

const percent = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })

/** 54.2 → "54.2%" */
export function formatPercent(value: number): string {
  return `${percent.format(value)}%`
}
