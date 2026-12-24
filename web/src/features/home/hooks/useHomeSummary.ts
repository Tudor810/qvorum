// ViewModel of the resident's home page. Each part loads on its own, so one that fails does not hide the others.
import { useState } from 'react'
import { useAuth } from '../../auth'
import { payableBill, useBills } from '../../bills'
import { useMyIssues } from '../../issues'
import { useMeters } from '../../meters'
import { useAnnouncements } from '../../notice-board'
import { useVotes } from '../../votes'
import { isoDateOf, isOverdue, metersToRead, unreadAnnouncements, unresolvedIssues, votesToCast } from '../utils/summary'

export function useHomeSummary() {
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const [today] = useState(() => isoDateOf(new Date()))
  const month = today.slice(0, 7)

  const bills = useBills(apartmentId)
  const meters = useMeters(apartmentId)
  const votes = useVotes()
  const notices = useAnnouncements()
  const issues = useMyIssues()

  const bill = payableBill(bills.bills)
  return {
    firstName: user?.firstName ?? '',
    hasApartment: apartmentId !== null,
    month,
    bill: {
      loading: bills.loading,
      error: bills.error,
      /** The bill to pay (it includes the older unpaid ones), or null when everything is paid. */
      toPay: bill,
      overdue: bill !== null && isOverdue(bill, today),
      hasBills: bills.bills.length > 0,
    },
    meters: {
      loading: meters.loading,
      error: meters.error,
      toRead: metersToRead(meters.meters, month),
      hasMeters: meters.meters.length > 0,
    },
    votes: {
      loading: votes.loading,
      error: votes.error,
      // Only apartments vote.
      toCast: apartmentId === null ? [] : votesToCast(votes.open),
    },
    notices: { loading: notices.loading, error: notices.error, unread: unreadAnnouncements(notices.announcements) },
    issues: { loading: issues.loading, error: issues.error, unresolved: unresolvedIssues(issues.issues) },
  }
}
