// ViewModel of the notice board list, with its type filter.
import type { AnnouncementType } from '@qvorum/shared';
import { useCallback, useState } from 'react';
import { useLoad } from '@/hooks/useLoad';
import { announcementsRequest } from '../api/noticeBoardApi';

export function useAnnouncements() {
  const [type, setType] = useState<AnnouncementType | undefined>();
  const { data, loading, error, refreshing, refresh, retry } = useLoad(
    useCallback(() => announcementsRequest(type), [type]),
  );
  return { announcements: data, type, changeType: setType, loading, error, refreshing, refresh, retry };
}
