// ViewModel of the resident's home page. Each part loads on its own, so one that fails does not hide the others.
import {
  isoDateOf,
  isOverdue,
  metersToRead,
  payableBill,
  unreadAnnouncements,
  unresolvedIssues,
  votesToCast,
} from '@qvorum/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '@/features/auth';
import { useBills } from '@/features/bills';
import { useMyIssues } from '@/features/issues';
import { useMeters } from '@/features/meters';
import { useAnnouncements } from '@/features/notice-board';
import { useVotes } from '@/features/votes';
import { useReloadHome } from './useReloadHome';

/** What a card needs to show its loading or error line. */
const statusOf = ({ loading, error, retry }: { loading: boolean; error: string | null; retry: () => void }) => ({
  loading,
  error,
  retry,
});

export function useHomeSummary() {
  const { user } = useAuth();
  const hasApartment = !!user && user.apartmentId !== null;
  const [today, setToday] = useState(() => isoDateOf(new Date()));
  const month = today.slice(0, 7);

  const bills = useBills();
  const meters = useMeters();
  const votes = useVotes();
  const notices = useAnnouncements();
  const issues = useMyIssues();

  // The app can stay open for days, so the date is read again with the data.
  const updateToday = useCallback(() => setToday(isoDateOf(new Date())), []);
  useFocusEffect(updateToday);

  const { refresh: refreshBills } = bills;
  const { refresh: refreshMeters } = meters;
  const { refresh: refreshVotes } = votes;
  const { refresh: refreshNotices } = notices;
  const { refresh: refreshIssues } = issues;
  const reload = useCallback(() => {
    updateToday();
    return Promise.all([refreshBills(), refreshMeters(), refreshVotes(), refreshNotices(), refreshIssues()]);
  }, [updateToday, refreshBills, refreshMeters, refreshVotes, refreshNotices, refreshIssues]);
  const { refreshing, refresh } = useReloadHome(reload);

  const toPay = bills.bills && payableBill(bills.bills);
  return {
    firstName: user?.firstName ?? '',
    hasApartment,
    month,
    refreshing,
    refresh,
    bill: {
      ...statusOf(bills),
      loaded: bills.bills !== null,
      /** The bill to pay (it includes the older unpaid ones), or null when everything is paid. */
      toPay,
      overdue: toPay !== null && isOverdue(toPay, today),
      hasBills: !!bills.bills?.length,
    },
    meters: {
      ...statusOf(meters),
      loaded: meters.meters !== null,
      toRead: metersToRead(meters.meters ?? [], month),
      hasMeters: !!meters.meters?.length,
    },
    votes: {
      ...statusOf(votes),
      loaded: votes.votes !== null,
      // Only apartments vote.
      toCast: hasApartment ? votesToCast(votes.votes?.open ?? []) : [],
    },
    notices: {
      ...statusOf(notices),
      loaded: notices.announcements !== null,
      unread: unreadAnnouncements(notices.announcements ?? []),
    },
    issues: {
      ...statusOf(issues),
      loaded: issues.issues !== null,
      unresolved: unresolvedIssues(issues.issues ?? []),
    },
  };
}
