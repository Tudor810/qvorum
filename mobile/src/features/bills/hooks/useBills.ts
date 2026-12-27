// ViewModel: the apartment's published bills, newest first.
import { monthOf } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { billsRequest } from '../api/billsApi';

export function useBills() {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const [thisMonth] = useState(() => monthOf(new Date()));
  const { data: bills, ...page } = useLoad(
    // An account without an apartment has nothing to load.
    useCallback(async () => (apartmentId === null ? [] : billsRequest(apartmentId)), [apartmentId]),
  );
  return {
    ...page,
    bills,
    hasApartment: apartmentId !== null,
    /** The current month when its bill is not out yet, to say so on the page; otherwise null. */
    unpublishedMonth: bills && !bills.some((b) => b.month === thisMonth) ? thisMonth : null,
  };
}
