// ViewModel of the meters list: the apartment's meters with their last reading.
import { useCallback } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { metersRequest } from '../api/metersApi';

export function useMeters() {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const { data: meters, ...page } = useLoad(
    // An account without an apartment has nothing to load.
    useCallback(async () => (apartmentId === null ? [] : metersRequest(apartmentId)), [apartmentId]),
  );
  return { ...page, meters, hasApartment: apartmentId !== null };
}
