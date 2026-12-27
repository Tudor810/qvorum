// ViewModel of one month's bill. A month that is not published gives the server's message as the error.
import { useCallback } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { billRequest } from '../api/billsApi';

export function useBill(month: string) {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const { data: bill, ...page } = useLoad(
    useCallback(async () => (apartmentId === null ? null : billRequest(apartmentId, month)), [apartmentId, month]),
  );
  return { ...page, bill, hasApartment: apartmentId !== null };
}
