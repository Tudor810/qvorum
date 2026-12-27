// ViewModel of the Occupants page: the apartment's current declaration, kept up to date after a change.
import { ApiError, type OccupancyDeclaration } from '@qvorum/shared';
import { useCallback } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { occupancyRequest } from '../api/occupantsApi';

/** In an object, so "no declaration yet" is not confused with "not loaded". */
interface Occupancy {
  declaration: OccupancyDeclaration | null;
}

export function useOccupancy() {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const { data, setData, ...page } = useLoad<Occupancy>(
    useCallback(async () => {
      if (apartmentId === null) return { declaration: null }; // nothing to load
      try {
        return { declaration: await occupancyRequest(apartmentId) };
      } catch (err) {
        // 404: no declaration yet. The page shows the form so the resident can make the first one.
        if (err instanceof ApiError && err.status === 404) return { declaration: null };
        throw err;
      }
    }, [apartmentId]),
  );
  return {
    ...page,
    apartmentId,
    occupancy: data,
    declared: (declaration: OccupancyDeclaration) => setData({ declaration }),
  };
}
