// ViewModel of one meter with its readings, newest first; a new reading replaces the same month's.
import { ApiError, strings, type MeterReading } from '@qvorum/shared';
import { useCallback } from 'react';
import { useAuth } from '@/features/auth';
import { useLoad } from '@/hooks/useLoad';
import { metersRequest, readingsRequest } from '../api/metersApi';

export function useMeter(id: number) {
  const apartmentId = useAuth().user?.apartmentId ?? null;
  const { data, setData, ...page } = useLoad(
    useCallback(async () => {
      // The contract has no "one meter" endpoint: the meter comes from the apartment's list.
      const meters = apartmentId === null ? [] : await metersRequest(apartmentId);
      const meter = meters.find((m) => m.id === id);
      if (!meter) throw new ApiError(404, { message: strings.meters.notFound });
      return { meter, readings: await readingsRequest(id) };
    }, [apartmentId, id]),
  );

  function readingSaved(reading: MeterReading) {
    if (!data) return;
    const others = data.readings.filter((r) => r.month !== reading.month);
    setData({ ...data, readings: [reading, ...others].sort((a, b) => b.month.localeCompare(a.month)) });
  }

  return { ...page, meter: data?.meter ?? null, readings: data?.readings ?? [], readingSaved };
}
